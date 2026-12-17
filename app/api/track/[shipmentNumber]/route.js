import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { getSupabase as getSupabaseLib } from "@/lib/supabase"

export const dynamic = "force-dynamic"
export const revalidate = 0

function getSupabase() {
  return getSupabaseLib()
}

async function checkAdmin(supabase) {
  const cookieStore = await cookies()
  const sessionStr = cookieStore.get("admin_session")?.value
  if (!sessionStr) return false

  let sessionId = null
  try {
    const parsed = JSON.parse(sessionStr)
    sessionId = parsed.sessionId || null
  } catch {
    sessionId = sessionStr
  }
  if (!sessionId) return false

  const { data: sessionRow } = await supabase
    .from("sessions")
    .select("id, user_id, type, expires_at")
    .eq("id", sessionId)
    .eq("type", "admin")
    .maybeSingle()

  if (!sessionRow) return false
  if (sessionRow.expires_at && new Date(sessionRow.expires_at) < new Date()) {
    return false
  }

  const { data: user } = await supabase
    .from("users")
    .select('"User ID", Role')
    .eq("User ID", sessionRow.user_id)
    .maybeSingle()

  if (!user) return false

  const blockedRoles = ["Driver", "Store Owner", "Taxi Driver"]
  if (blockedRoles.includes(user.Role)) return false

  return true
}

export async function GET(req, { params }) {
  try {
    const supabase = getSupabase()
    const { shipmentNumber } = await params

    const { data: receiving, error } = await supabase
      .from("express_receiving")
      .select("*")
      .eq("Shipment Number", shipmentNumber)
      .maybeSingle()

    if (error || !receiving) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

        const { data: trader } = await supabase
      .from("express_traders")
      .select('"Trader ID", "Name", "Type", "Phone 1"')
      .eq("Trader ID", receiving["Trader ID"])
      .maybeSingle()

    const isAdmin = await checkAdmin(supabase)

    if (!isAdmin) {
      if (receiving["Status"] === "Delivered") {
        return NextResponse.json({ error: "Not found" }, { status: 404 })
      }

      return NextResponse.json({
        success: true,
        isAdmin: false,
        parcel: {
          "Shipment Number": receiving["Shipment Number"],
          "From": trader?.["Name"] || null,
          "Area": receiving["Area"],
          "Quantity": receiving["Quantity"],
          "COD Amount": receiving["COD Amount"],
          "COD Currency": receiving["COD Currency"],
          "Status": receiving["Status"]
        }
      })
    }
    const { data: inventory } = await supabase
      .from("express_inventory")
      .select("*")
      .eq("Shipment Number", shipmentNumber)
      .maybeSingle()

    const { data: movements } = await supabase
      .from("express_stock_movements")
      .select("*")
      .eq("Shipment Number", shipmentNumber)

    return NextResponse.json({
      success: true,
      isAdmin: true,
      parcel: receiving,
      trader: trader || null,
      inventory: inventory || null,
      movements: movements || []
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
