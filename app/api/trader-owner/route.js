import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { getSupabase as getSupabaseLib } from "@/lib/supabase"

export const dynamic = "force-dynamic"
export const revalidate = 0

function getSupabase() {
  return getSupabaseLib()
}

// مين فايت - من الجلسة - ولازم يكون تاجر
async function getTrader(supabase) {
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
    .select('"User ID", Name, Mobile, Role, "Trader ID"')
    .eq("User ID", sessionRow.user_id)
    .maybeSingle()

  if (!user) return null
  if (user.Role !== "Trader") return null
  if (!user["Trader ID"]) return null

  return user
}

export async function GET() {
  try {
    const supabase = getSupabase()
    const user = await getTrader(supabase)
    if (!user) {
      return NextResponse.json({ error: "مش فايت كتاجر" }, { status: 401 })
    }

    const traderId = user["Trader ID"]

    // بيانات التاجر نفسه
    const { data: trader, error: traderError } = await supabase
      .from("express_traders")
      .select('"Trader ID", "Name", "Type", "Contact Person", "Phone 1", "Address", "Area", "Payment Method", "Payment Agreement", "Status"')
      .eq("Trader ID", traderId)
      .maybeSingle()

    if (traderError) {
      return NextResponse.json({ error: traderError.message }, { status: 500 })
    }
    if (!trader) {
      return NextResponse.json({ error: "التاجر مش موجود" }, { status: 404 })
    }

    // طلباتو بس - والخانات اللي بتهمو بس
    const { data: orders, error: ordersError } = await supabase
      .from("express_receiving")
      .select('"Receiving ID", "Shipment Number", "Customer Name", "Customer Phone", "Customer Address", "Area", "COD Amount", "COD Currency", "Status", "Trader Payment ID", "Created Date"')
      .eq("Trader ID", traderId)
      .order("Created Date", { ascending: false })

    if (ordersError) {
      return NextResponse.json({ error: ordersError.message }, { status: 500 })
    }
        // الحالة الحالية من المخزون - متل صفحة الاكسبريس
    const receivingIds = (orders || []).map(function (order) {
      return order["Receiving ID"]
    })

    let inventory = []
    if (receivingIds.length > 0) {
      const { data: inventoryData, error: inventoryError } = await supabase
        .from("express_inventory")
        .select('"Receiving ID", "Status"')
        .in("Receiving ID", receivingIds)

      if (inventoryError) {
        return NextResponse.json({ error: inventoryError.message }, { status: 500 })
      }
      inventory = inventoryData || []
    }

    const ordersWithStatus = (orders || []).map(function (order) {
      const item = inventory.find(function (row) {
        return row["Receiving ID"] === order["Receiving ID"]
      })
      return {
        ...order,
        "Inventory Status": item ? item["Status"] : order["Status"]
      }
    })

    // دفعاتو بس
    const { data: payments, error: paymentsError } = await supabase
      .from("express_trader_payments")
      .select('"Payment ID", "Payment Number", "Currency", "Total Amount", "Paid Amount", "Delivery Cost", "Note", "Created Date"')
      .eq("Trader ID", traderId)
      .order("Created Date", { ascending: false })

    if (paymentsError) {
      return NextResponse.json({ error: paymentsError.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      trader: trader,
      orders: ordersWithStatus,
      payments: payments || []
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
