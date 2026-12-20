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

    const { data: traders, error: tradersError } = await supabase
      .from("express_traders")
      .select("*")

    if (tradersError) {
      return NextResponse.json({ error: tradersError.message }, { status: 500 })
    }

    const { data: orders, error: ordersError } = await supabase
      .from("express_receiving")
      .select("*")
      .order("Created Date", { ascending: false })

    if (ordersError) {
      return NextResponse.json({ error: ordersError.message }, { status: 500 })
    }

    const { data: payments, error: paymentsError } = await supabase
      .from("express_trader_payments")
      .select("*")
      .order("Created Date", { ascending: false })

    if (paymentsError) {
      return NextResponse.json({ error: paymentsError.message }, { status: 500 })
    }

        const { data: inventory, error: inventoryError } = await supabase
      .from("express_inventory")
      .select('"Receiving ID", "Status"')

    if (inventoryError) {
      return NextResponse.json({ error: inventoryError.message }, { status: 500 })
    }

    const report = (traders || []).map(function (trader) {
            const myOrders = (orders || [])
        .filter(function (order) {
          return order["Trader ID"] === trader["Trader ID"]
        })
        .map(function (order) {
          const item = (inventory || []).find(function (row) {
            return row["Receiving ID"] === order["Receiving ID"]
          })
          return {
            ...order,
            "Inventory Status": item ? item["Status"] : order["Status"]
          }
        })

      const myPayments = (payments || []).filter(function (payment) {
        return payment["Trader ID"] === trader["Trader ID"]
      })

      return {
        "Trader ID": trader["Trader ID"],
        "Name": trader["Name"] || "",
        "Phone": trader["Phone 1"] || trader["Phone"] || "",
        "orders": myOrders,
        "payments": myPayments
      }
    })

    return NextResponse.json({ success: true, traders: report })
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
    const traderId = body["Trader ID"]
    const receivingIds = body["Receiving IDs"] || []
    const paidAmount = Number(body["Paid Amount"])
    const note = body["Note"] || ""

    if (!traderId) {
      return NextResponse.json({ error: "ناقص التاجر" }, { status: 400 })
    }
    if (!Array.isArray(receivingIds) || receivingIds.length === 0) {
      return NextResponse.json({ error: "حدد أوردر واحد عالأقل" }, { status: 400 })
    }
    if (isNaN(paidAmount) || paidAmount < 0) {
      return NextResponse.json({ error: "اكتب المبلغ المدفوع صح" }, { status: 400 })
    }

    const { data: orders, error: ordersError } = await supabase
      .from("express_receiving")
      .select("*")
      .in("Receiving ID", receivingIds)

    if (ordersError) {
      return NextResponse.json({ error: ordersError.message }, { status: 500 })
    }
    if (!orders || orders.length !== receivingIds.length) {
      return NextResponse.json({ error: "في أوردر مش موجود" }, { status: 404 })
    }

    for (const order of orders) {
      if (order["Trader ID"] !== traderId) {
        return NextResponse.json({ error: "في أوردر مش لهالتاجر" }, { status: 400 })
      }
      if (order["Status"] !== "Delivered") {
        return NextResponse.json(
          { error: "هالطرد بعد ما تسلّم: " + order["Shipment Number"] },
          { status: 400 }
        )
      }
      if (order["Trader Payment ID"]) {
        return NextResponse.json(
          { error: "هالطرد اندفع قبل: " + order["Shipment Number"] },
          { status: 400 }
        )
      }
    }

    const currency = orders[0]["COD Currency"] || "USD"

    for (const order of orders) {
      if ((order["COD Currency"] || "USD") !== currency) {
        return NextResponse.json(
          { error: "ما فيك تخلط USD و LBP بنفس الدفعة" },
          { status: 400 }
        )
      }
    }

    const totalAmount = orders.reduce(function (sum, order) {
      return sum + Number(order["COD Amount"] || 0)
    }, 0)

    if (paidAmount > totalAmount) {
      return NextResponse.json(
        { error: "المدفوع أكبر من مجموع الوصولات" },
        { status: 400 }
      )
    }

    const deliveryCost = totalAmount - paidAmount

    const { data: payment, error: paymentError } = await supabase
      .from("express_trader_payments")
      .insert({
        "Trader ID": traderId,
        "Currency": currency,
        "Total Amount": totalAmount,
        "Paid Amount": paidAmount,
        "Delivery Cost": deliveryCost,
        "Paid By": admin.Name + " - " + admin.Mobile,
        "Note": note
      })
      .select("*")
      .single()

    if (paymentError) {
      return NextResponse.json({ error: paymentError.message }, { status: 500 })
    }

    const { error: updateError } = await supabase
      .from("express_receiving")
      .update({
        "Trader Payment ID": payment["Payment ID"],
        "Trader Paid Date": new Date().toISOString()
      })
      .in("Receiving ID", receivingIds)

    if (updateError) {
      await supabase
        .from("express_trader_payments")
        .delete()
        .eq("Payment ID", payment["Payment ID"])

      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      payment: payment,
      orders: orders
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
