import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { getSupabase as getSupabaseLib } from "@/lib/supabase"

export const dynamic = "force-dynamic"
export const revalidate = 0

function getSupabase() {
  return getSupabaseLib()
}

async function getAdmin(supabase) {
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
  if (user.Role !== "Admin" && user.Role !== "Accounting") return null

  return user
}

export async function GET() {
  try {
    const supabase = getSupabase()
    const admin = await getAdmin(supabase)
    if (!admin) {
      return NextResponse.json({ error: "مش فايت كأدمن" }, { status: 401 })
    }

    const { data: drivers, error: driversError } = await supabase
      .from("users")
      .select('"User ID", Name, Mobile, Role')
      .eq("Role", "Driver")

    if (driversError) {
      return NextResponse.json({ error: driversError.message }, { status: 500 })
    }

    const { data: inventory } = await supabase
      .from("express_inventory")
      .select("*")
      .in("Status", ["With Driver", "Return Pending"])

    const { data: movements } = await supabase
      .from("express_stock_movements")
      .select("*")
      .in("Movement Type", ["تسليم زبون", "فشل تسليم", "مرتجع"])
      .order("Created Date", { ascending: false })

    const todayBeirut = new Date().toLocaleDateString("en-CA", {
      timeZone: "Asia/Beirut"
    })

    const receivingIds = (movements || []).map(function (movement) {
      return movement["Receiving ID"]
    })

    let receiving = []
    if (receivingIds.length > 0) {
      const { data } = await supabase
        .from("express_receiving")
        .select("*")
        .in("Receiving ID", receivingIds)
      receiving = data || []
    }

    function orderOf(movement) {
      return receiving.find(function (item) {
        return item["Receiving ID"] === movement["Receiving ID"]
      }) || {}
    }

    const report = (drivers || []).map(function (driver) {
      const doneBy = driver.Name + " - " + driver.Mobile

      const myInventory = (inventory || []).filter(function (item) {
        return item["Driver ID"] === driver["User ID"]
      })

      const myMovements = (movements || []).filter(function (movement) {
        return movement["Done By"] === doneBy
      })

      const todayMovements = myMovements.filter(function (movement) {
        const day = new Date(movement["Created Date"]).toLocaleDateString("en-CA", {
          timeZone: "Asia/Beirut"
        })
        return day === todayBeirut
      })

      function countToday(type) {
        return todayMovements.filter(function (movement) {
          return movement["Movement Type"] === type
        }).length
      }

      const unsettled = myMovements
        .filter(function (movement) {
          return movement["Movement Type"] === "تسليم زبون" && !movement["Settled"]
        })
        .map(function (movement) {
          const order = orderOf(movement)
          return {
            "Movement ID": movement["Movement ID"],
            "Shipment Number": movement["Shipment Number"],
            "Customer Name": order["Customer Name"] || "",
            "Area": order["Area"] || "",
            "COD Amount": order["COD Amount"] || 0,
            "COD Currency": order["COD Currency"] || "USD",
            "Created Date": movement["Created Date"]
          }
        })

      const todayList = todayMovements.map(function (movement) {
        const order = orderOf(movement)
        return {
          "Movement ID": movement["Movement ID"],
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

      return {
        "User ID": driver["User ID"],
        "Name": driver.Name,
        "Mobile": driver.Mobile,
        "withDriver": myInventory.filter(function (item) {
          return item["Status"] === "With Driver"
        }).length,
        "returnPending": myInventory.filter(function (item) {
          return item["Status"] === "Return Pending"
        }).length,
        "deliveredToday": countToday("تسليم زبون"),
        "failedToday": countToday("فشل تسليم"),
        "returnedToday": countToday("مرتجع"),
        "unsettled": unsettled,
        "todayList": todayList
      }
    })

    return NextResponse.json({ success: true, drivers: report })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function POST(req) {
  try {
    const supabase = getSupabase()
    const admin = await getAdmin(supabase)
    if (!admin) {
      return NextResponse.json({ error: "مش فايت كأدمن" }, { status: 401 })
    }

    const body = await req.json()
    const movementId = body["Movement ID"]

    if (!movementId) {
      return NextResponse.json({ error: "ناقص الحركة" }, { status: 400 })
    }

    const { data: movement } = await supabase
      .from("express_stock_movements")
      .select("*")
      .eq("Movement ID", movementId)
      .maybeSingle()

    if (!movement) {
      return NextResponse.json({ error: "هالحركة مش موجودة" }, { status: 404 })
    }
    if (movement["Movement Type"] !== "تسليم زبون") {
      return NextResponse.json({ error: "هيدي مش حركة تسليم" }, { status: 400 })
    }
    if (movement["Settled"]) {
      return NextResponse.json({ error: "هالطرد تحاسب already" }, { status: 400 })
    }

    const { error } = await supabase
      .from("express_stock_movements")
      .update({
        "Settled": true,
        "Settled Date": new Date().toISOString(),
        "Settled By": admin.Name + " - " + admin.Mobile
      })
      .eq("Movement ID", movementId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
