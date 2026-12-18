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
    .select('"User ID", Name, Mobile, Role, Status, Active')
    .eq("User ID", sessionRow.user_id)
    .maybeSingle()

  if (!user) return null
  if (user.Role !== "Driver" && user.Role !== "Admin") return null

  return user
}

export async function GET(req) {
  try {
    const supabase = getSupabase()
    const driver = await getDriver(supabase)
    if (!driver) {
      return NextResponse.json({ error: "مش فايت كسائق" }, { status: 401 })
    }

    const standCode = new URL(req.url).searchParams.get("stand")
    if (!standCode) {
      return NextResponse.json({ error: "ناقص الستاند" }, { status: 400 })
    }

    const standNumber = Number(String(standCode).replace("LOC-", ""))
    const { data: stand } = await supabase
      .from("express_stands")
      .select("*")
      .eq("Stand Number", standNumber)
      .maybeSingle()

    if (!stand) {
      return NextResponse.json({ error: "هالستاند مش موجود: " + standCode }, { status: 404 })
    }
    if (stand["Status"] !== "Active") {
      return NextResponse.json({ error: "هالستاند موقّف: " + stand["Name"] }, { status: 400 })
    }

    const { data: inventory, error: inventoryError } = await supabase
      .from("express_inventory")
      .select("*")
      .eq("Zone", standCode)
      .eq("Status", "Sorting")

    if (inventoryError) {
      return NextResponse.json({ error: inventoryError.message }, { status: 500 })
    }

    const receivingIds = inventory.map(function (item) {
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

      orders = receiving.map(function (order) {
        return {
          "Shipment Number": order["Shipment Number"],
          "Customer Name": order["Customer Name"],
          "Customer Phone": order["Customer Phone"],
          "Area": order["Area"],
          "Quantity": order["Quantity"],
          "COD Amount": order["COD Amount"],
          "COD Currency": order["COD Currency"]
        }
      })
    }

    return NextResponse.json({ success: true, stand: stand, orders: orders })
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
    const standCode = body["Stand Code"]

    if (!shipmentNumber || !standCode) {
      return NextResponse.json({ error: "ناقص الطرد او الستاند" }, { status: 400 })
    }

    const { data: order } = await supabase
      .from("express_receiving")
      .select("*")
      .eq("Shipment Number", shipmentNumber)
      .maybeSingle()

    if (!order) {
      return NextResponse.json({ error: "هالطرد مش موجود: " + shipmentNumber }, { status: 404 })
    }

    const { data: inventory } = await supabase
      .from("express_inventory")
      .select("*")
      .eq("Receiving ID", order["Receiving ID"])
      .maybeSingle()

    if (!inventory) {
      return NextResponse.json({ error: "هالطرد مش بالمخزون" }, { status: 404 })
    }
    if (inventory["Status"] === "With Driver") {
      return NextResponse.json({ error: "هالطرد أصلاً مع سائق" }, { status: 400 })
    }
    if (inventory["Status"] === "Delivered") {
      return NextResponse.json({ error: "هالطرد تسلّم already" }, { status: 400 })
    }
    if (inventory["Zone"] !== standCode) {
      return NextResponse.json(
        { error: "هالطرد مش عهالستاند، هو ع " + (inventory["Zone"] || "المستودع") },
        { status: 400 }
      )
    }

    const { error: inventoryError } = await supabase
      .from("express_inventory")
      .update({
        "Zone": null,
        "Status": "With Driver",
        "Updated Date": new Date().toISOString()
      })
      .eq("Inventory ID", inventory["Inventory ID"])

    if (inventoryError) {
      return NextResponse.json({ error: inventoryError.message }, { status: 500 })
    }

    await supabase
      .from("express_receiving")
      .update({ "Status": "With Driver" })
      .eq("Receiving ID", order["Receiving ID"])

    const doneBy = driver.Name + " - " + driver.Mobile

    const { error: movementError } = await supabase
      .from("express_stock_movements")
      .insert([
        {
          "Shipment Number": shipmentNumber,
          "Receiving ID": order["Receiving ID"],
          "From Location": standCode,
          "To Location": "مع السائق - " + driver.Name,
          "Quantity Moved": order["Quantity"],
          "Movement Type": "سحب سائق",
          "Done By": doneBy
        }
      ])

    if (movementError) {
      return NextResponse.json({ error: movementError.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      order: {
        "Shipment Number": order["Shipment Number"],
        "Customer Name": order["Customer Name"],
        "Area": order["Area"],
        "Quantity": order["Quantity"],
        "COD Amount": order["COD Amount"],
        "COD Currency": order["COD Currency"]
      }
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
