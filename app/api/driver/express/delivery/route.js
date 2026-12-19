import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { getSupabase as getSupabaseLib } from "@/lib/supabase"

export const dynamic = "force-dynamic"
export const revalidate = 0

function getSupabase() {
  return getSupabaseLib()
}

async function getDriver(supabase) {
  const cookieStore = await cookies()
  const sessionStr = cookieStore.get("admin_session")?.value
  if (!sessionStr) return null

  let sessionId = null
  try {
    const parsed = JSON.parse(sessionStr)
    sessionId = parsed.sessionId || null
  } catch {
    sessionId = sessionStr
  }
  if (!sessionId) return null

  const { data: sessionRow } = await supabase
    .from("sessions")
    .select("id, user_id, type, expires_at")
    .eq("id", sessionId)
    .eq("type", "admin")
    .maybeSingle()

  if (!sessionRow) return null
  if (sessionRow.expires_at && new Date(sessionRow.expires_at) < new Date()) return null

  const { data: user } = await supabase
    .from("users")
    .select('"User ID", Name, Mobile, Role')
    .eq("User ID", sessionRow.user_id)
    .maybeSingle()

  if (!user) return null
  if (user.Role !== "Driver" && user.Role !== "Admin") return null

  return user
}

export async function GET() {
  try {
    const supabase = getSupabase()
    const driver = await getDriver(supabase)
    if (!driver) {
      return NextResponse.json({ error: "مش فايت كسائق" }, { status: 401 })
    }

    const { data: inventory, error: inventoryError } = await supabase
      .from("express_inventory")
      .select("*")
      .eq("Status", "With Driver")
      .eq("Driver ID", driver["User ID"])

    if (inventoryError) {
      return NextResponse.json({ error: inventoryError.message }, { status: 500 })
    }

    const receivingIds = (inventory || []).map(function (item) {
      return item["Receiving ID"]
    })

    let orders = []
    if (receivingIds.length > 0) {
      const { data: receiving, error: receivingError } = await supabase
        .from("express_receiving")
        .select("*")
        .in("Receiving ID", receivingIds)

      if (receivingError) {
        return NextResponse.json({ error: receivingError.message }, { status: 500 })
      }

      orders = receiving
    }
            const doneBy = driver.Name + " - " + driver.Mobile

    const { data: movements } = await supabase
      .from("express_stock_movements")
      .select("*")
      .eq("Done By", doneBy)
      .in("Movement Type", ["سحب سائق", "إرجاع عالستاند", "تسليم زبون", "فشل تسليم", "مرتجع"])
      .order("Created Date", { ascending: false })

    const todayBeirut = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Beirut"
    })

    const todayMovements = (movements || []).filter(function (movement) {
      const movementDay = new Date(movement["Created Date"]).toLocaleDateString("en-CA", {
        timeZone: "Asia/Beirut"
      })
      return movementDay === todayBeirut
    })

        const outcomeTypes = ["تسليم زبون", "فشل تسليم", "مرتجع"]
    const latestByShipment = {}
    todayMovements.forEach(function (movement) {
      if (!outcomeTypes.includes(movement["Movement Type"])) return
      if (!latestByShipment[movement["Shipment Number"]]) {
        latestByShipment[movement["Shipment Number"]] = movement
      }
    })

    const unsettledOld = (movements || []).filter(function (movement) {
      return (
        movement["Movement Type"] === "تسليم زبون" &&
        !movement["Settled"] &&
        !latestByShipment[movement["Shipment Number"]]
      )
    })

    const todayList = Object.values(latestByShipment).concat(unsettledOld)

    function countToday(type) {
      return todayMovements.filter(function (movement) {
        return movement["Movement Type"] === type
      }).length
    }

    const summary = {
      pulledToday: countToday("سحب سائق"),
      returnedStandToday: countToday("إرجاع عالستاند"),
      deliveredToday: countToday("تسليم زبون"),
      failedToday: countToday("فشل تسليم"),
      returnedToday: countToday("مرتجع")
    }

    const todayReceivingIds = todayList.map(function (movement) {
return movement["Receiving ID"]
})

    let todayOrders = []
    if (todayReceivingIds.length > 0) {
      const { data: todayReceiving } = await supabase
        .from("express_receiving")
        .select("*")
        .in("Receiving ID", todayReceivingIds)

      todayOrders = todayList.map(function (movement) {
        const order = (todayReceiving || []).find(function (item) {
          return item["Receiving ID"] === movement["Receiving ID"]
        }) || {}

        return {
          "Shipment Number": movement["Shipment Number"],
          "Customer Name": order["Customer Name"] || "",
          "Area": order["Area"] || "",
          "COD Amount": order["COD Amount"] || 0,
          "COD Currency": order["COD Currency"] || "USD",
          "Movement Type": movement["Movement Type"],
          "Settled": movement["Settled"] || false,
          "Note": movement["Note"] || "",
          "Created Date": movement["Created Date"]
        }
      })
    }

            return NextResponse.json({
      success: true,
      orders: orders,
      todayOrders: todayOrders,
      summary: summary
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function POST(req) {
  try {
    const supabase = getSupabase()
    const driver = await getDriver(supabase)
    if (!driver) {
      return NextResponse.json({ error: "مش فايت كسائق" }, { status: 401 })
    }

    const body = await req.json()
    const shipmentNumber = body["Shipment Number"]
    const action = body["Action"]
    const reason = body["Reason"] || ""
    const note = body["Note"] || ""

    if (!shipmentNumber || !action) {
      return NextResponse.json({ error: "ناقص الطرد او العملية" }, { status: 400 })
    }

    const [orderResult, inventoryResult] = await Promise.all([
      supabase
        .from("express_receiving")
        .select("*")
        .eq("Shipment Number", shipmentNumber)
        .maybeSingle(),
      supabase
        .from("express_inventory")
        .select("*")
        .eq("Shipment Number", shipmentNumber)
        .maybeSingle()
    ])

    const order = orderResult.data
    const inventory = inventoryResult.data

    if (!order || !inventory) {
      return NextResponse.json({ error: "هالطرد مش موجود: " + shipmentNumber }, { status: 404 })
    }
    if (inventory["Status"] === "Delivered") {
      return NextResponse.json({ error: "هالطرد تسلّم already" }, { status: 400 })
    }
    if (inventory["Status"] !== "With Driver") {
      return NextResponse.json({ error: "هالطرد مش مع سائق هلق" }, { status: 400 })
    }
    if (inventory["Driver ID"] && inventory["Driver ID"] !== driver["User ID"]) {
      return NextResponse.json(
        { error: "هالطرد مع سائق تاني: " + (inventory["Driver Name"] || "") },
        { status: 400 }
      )
    }

    const doneBy = driver.Name + " - " + driver.Mobile
    const now = new Date().toISOString()

    let inventoryUpdate
    let receivingStatus
    let movementType
    let toLocation

    if (action === "delivered") {
      inventoryUpdate = {
        "Zone": null,
        "Status": "Delivered",
        "Updated Date": now
      }
      receivingStatus = "Delivered"
      movementType = "تسليم زبون"

      toLocation = "الزبون - " + order["Customer Name"]
    } else if (action === "failed") {
      inventoryUpdate = {
        "Zone": null,
        "Status": "In Warehouse",
        "Driver ID": null,
        "Driver Name": null,
        "Updated Date": now
      }
           receivingStatus = "In Warehouse"
      movementType = "فشل تسليم"
      toLocation = "رجع عالمستودع"
    } else if (action === "returned") {
      inventoryUpdate = {
        "Zone": null,
        "Status": "Returned",
        "Driver ID": null,
        "Driver Name": null,
        "Updated Date": now
      }
      receivingStatus = "Returned"
      movementType = "مرتجع"
      toLocation = "رجع للتاجر"
        } else if (action === "return_stand") {
      const { data: pullMovement } = await supabase
        .from("express_stock_movements")
        .select("*")
        .eq("Shipment Number", shipmentNumber)
        .eq("Movement Type", "سحب سائق")
        .order("Created Date", { ascending: false })
        .limit(1)
        .maybeSingle()

      const standCode = pullMovement ? pullMovement["From Location"] : null
      if (!standCode) {
        return NextResponse.json({ error: "ما عرفنا عأي ستاند يرجع" }, { status: 400 })
      }

      inventoryUpdate = {
        "Zone": standCode,
        "Status": "Sorting",
        "Driver ID": null,
        "Driver Name": null,
        "Updated Date": now
      }
      receivingStatus = "Sorting"
      movementType = "إرجاع عالستاند"
      toLocation = standCode
    } else {
      return NextResponse.json({ error: "عملية مش معروفة" }, { status: 400 })
    }

        const inventoryResult2 = await supabase
      .from("express_inventory")
      .update(inventoryUpdate)
      .eq("Inventory ID", inventory["Inventory ID"])

    if (inventoryResult2.error) {
      return NextResponse.json({ error: inventoryResult2.error.message }, { status: 500 })
    }

    const receivingResult2 = await supabase
      .from("express_receiving")
      .update({ "Status": receivingStatus })
      .eq("Receiving ID", order["Receiving ID"])

    if (receivingResult2.error) {
      return NextResponse.json({ error: receivingResult2.error.message }, { status: 500 })
    }

    const movementNote = [reason, note].filter(Boolean).join(" - ")

    const movementResult = await supabase
      .from("express_stock_movements")
      .insert([
        {
          "Shipment Number": shipmentNumber,
          "Receiving ID": order["Receiving ID"],
          "From Location": "مع السائق - " + driver.Name,
          "To Location": toLocation,
          "Quantity Moved": order["Quantity"],
          "Movement Type": movementType,
          "Done By": doneBy,
          "Note": movementNote || null
        }
      ])

    if (movementResult.error) {
      return NextResponse.json({ error: movementResult.error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, action: action })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
