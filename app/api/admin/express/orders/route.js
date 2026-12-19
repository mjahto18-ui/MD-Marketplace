import { NextResponse } from "next/server"
import { getSupabase as getSupabaseLib } from "@/lib/supabase"

export const dynamic = "force-dynamic"
export const revalidate = 0

function getSupabase() {
  return getSupabaseLib()
}

export async function GET() {
  try {
    const supabase = getSupabase()

    const receivingResult = await supabase
      .from("express_receiving")
      .select("*")
      .order("Created Date", { ascending: false })

    if (receivingResult.error) {
      return NextResponse.json({ error: receivingResult.error.message }, { status: 500 })
    }

    const inventoryResult = await supabase
      .from("express_inventory")
      .select("*")

    if (inventoryResult.error) {
      return NextResponse.json({ error: inventoryResult.error.message }, { status: 500 })
    }

    const tradersResult = await supabase
      .from("express_traders")
      .select("*")

    if (tradersResult.error) {
      return NextResponse.json({ error: tradersResult.error.message }, { status: 500 })
    }

    const orders = receivingResult.data.map(function (order) {
      const inventory = inventoryResult.data.find(function (item) {
        return item["Receiving ID"] === order["Receiving ID"]
      })

      const trader = tradersResult.data.find(function (item) {
        return item["Trader ID"] === order["Trader ID"]
      })

      return {
        ...order,
        "Trader Name": trader ? trader["Name"] : "",
        "Inventory Status": inventory ? inventory["Status"] : order["Status"],
        "Warehouse": inventory ? inventory["Warehouse"] : null,
        "Zone": inventory ? inventory["Zone"] : null,
        "Rack": inventory ? inventory["Rack"] : null
      }
    })

    return NextResponse.json({ success: true, orders: orders })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
