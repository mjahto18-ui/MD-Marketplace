import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { cookies } from "next/headers"

export const dynamic = "force-dynamic"
export const revalidate = 0

function getSupabase(){
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const url = rawUrl?.replace('/rest/v1','').replace(/\/$/,'')
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if(!url || !key) throw new Error("SUPABASE keys missing")
  return createClient(url, key)
}
async function getMe(supabase) {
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

  return user || null
}

export async function POST(req) {
  try {
    const supabase = getSupabase()
    const body = await req.json()

    const traderId = body["Trader ID"]
    const receiptNumber = body["Receipt Number"] || null
    const customerName = body["Customer Name"]
    const customerPhone = body["Customer Phone"]
    const customerAddress = body["Customer Address"] || null
    const area = body["Area"] || null
    const note = body["Note"] || null
    const itemsDescription = body["Items Description"] || null
    const quantity = Number(body["Quantity"] || 1)
    const weightDeclared = body["Weight Declared"] || null
    const weightActual = body["Weight Actual"] || null
    const fragile = body["Fragile"] || "No"
    const codAmount = Number(body["COD Amount"] || 0)
    const codCurrency = body["COD Currency"] || "USD"
    const deliveryCost = body["Delivery Cost"] || null
    const orderValue = Number(body["Order Value"] || 0)
    const inspectionStatus = body["Inspection Status"] || "مقبول"
    const inspectionNote = body["Inspection Note"] || null
    const inspectionPhoto = body["Inspection Photo"] || null
    const me = await getMe(supabase)
    const inspectedBy = me ? me.Name : null
    if (!traderId) {
      return NextResponse.json(
        { error: "Trader ID is required" },
        { status: 400 }
      )
    }

    if (!customerName || !customerPhone) {
      return NextResponse.json(
        { error: "Customer Name and Customer Phone are required" },
        { status: 400 }
      )
    }

    if (inspectionStatus !== "مقبول") {
      return NextResponse.json(
        { error: "Inspection must be مقبول to print label" },
        { status: 400 }
      )
    }

    const shipmentNumber = "MD-" + Date.now().toString().slice(-9)

    const { data: receivingData, error: receivingError } = await supabase
      .from("express_receiving")
      .insert([
        {
          "Shipment Number": shipmentNumber,
          "Trader ID": traderId,
          "Receipt Number": receiptNumber,
          "Customer Name": customerName,
          "Customer Phone": customerPhone,
          "Customer Address": customerAddress,
          "Area": area,
          "Note": note,
          "Items Description": itemsDescription,
          "Quantity": quantity,
          "Weight Declared": weightDeclared,
          "Weight Actual": weightActual,
          "Fragile": fragile,
          "COD Amount": codAmount,
          "COD Currency": codCurrency,
          "Delivery Cost": deliveryCost,
          "Order Value": orderValue,
          "Inspection Status": inspectionStatus,
          "Inspection Note": inspectionNote,
          "Inspection Photo": inspectionPhoto,
          "Inspected By": inspectedBy,
          "Status": "In Warehouse",
        },
      ])
      .select()
      .single()

    if (receivingError) {
      return NextResponse.json(
        { error: receivingError.message },
        { status: 500 }
      )
    }

    const { error: inventoryError } = await supabase
      .from("express_inventory")
      .insert([
        {
          "Shipment Number": shipmentNumber,
          "Receiving ID": receivingData["Receiving ID"],
          "Trader ID": traderId,
          "Quantity": quantity,
          "Status": "In Warehouse",
        },
      ])

    if (inventoryError) {
      return NextResponse.json(
        { error: inventoryError.message },
        { status: 500 }
      )
    }

    const { error: movementError } = await supabase
      .from("express_stock_movements")
      .insert([
        {
          "Shipment Number": shipmentNumber,
          "Receiving ID": receivingData["Receiving ID"],
          "From Location": "التاجر",
          "To Location": "المستودع",
          "Quantity Moved": quantity,
          "Movement Type": "استلام",
          "Done By": inspectedBy,
        },
      ])

    if (movementError) {
      return NextResponse.json(
        { error: movementError.message },
        { status: 500 }
      )
    }

    return NextResponse.json(
      {
        success: true,
        shipmentNumber: shipmentNumber,
        receiving: receivingData,
      },
      { status: 200 }
    )
  } catch (err) {
    return NextResponse.json(
      { error: err.message },
      { status: 500 }
    )
  }
}
