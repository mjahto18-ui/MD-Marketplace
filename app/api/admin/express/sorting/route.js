import { NextResponse } from "next/server"
import { getSupabase as getSupabaseLib } from "@/lib/supabase"

export const dynamic = "force-dynamic"
export const revalidate = 0

function getSupabase() {
  return getSupabaseLib()
}

export async function POST(req) {
  try {
    const supabase = getSupabase()
    const body = await req.json()

    const shipmentNumber = body["Shipment Number"]
    const standCode = body["Stand Code"]
    const standName = body["Stand Name"]
    const doneBy = body["Done By"] || null

    if (!shipmentNumber || !standCode) {
      return NextResponse.json({ error: "ناقص الطرد او الستاند" }, { status: 400 })
    }

    const receivingResult = await supabase
      .from("express_receiving")
      .select("*")
      .eq("Shipment Number", shipmentNumber)
      .single()

    if (receivingResult.error) {
      return NextResponse.json({ error: "هالطرد مش موجود: " + shipmentNumber }, { status: 404 })
    }

    const order = receivingResult.data

    const inventoryResult = await supabase
      .from("express_inventory")
      .select("*")
      .eq("Receiving ID", order["Receiving ID"])
      .single()

    if (inventoryResult.error) {
      return NextResponse.json({ error: inventoryResult.error.message }, { status: 500 })
    }

    const inventory = inventoryResult.data
    const isReturnPending = inventory["Status"] === "Return Pending"

    if (inventory["Status"] === "Delivered") {
      return NextResponse.json({ error: "هالطرد تسلّم already" }, { status: 400 })
    }

    if (inventory["Status"] === "With Driver") {
      return NextResponse.json({ error: "هالطرد مع السائق، مش بالمستودع" }, { status: 400 })
    }

      if (!isReturnPending && inventory["Zone"] === standCode) {
      return NextResponse.json({ error: "هالطرد أصلاً عهالستاند" }, { status: 400 })
    }

        const fromLocation = isReturnPending
      ? "مع السائق - " + (inventory["Driver Name"] || "")
      : inventory["Zone"] ? inventory["Zone"] : "المستودع"
    const toLocation = standCode + " - " + standName
    const movementType = isReturnPending
      ? "إرجاع عالستاند"
      : inventory["Zone"] ? "نقل" : "فرز"

    let movementDoneBy = doneBy
    let movementNote = null
    if (isReturnPending && inventory["Driver ID"]) {
      const { data: driverUser } = await supabase
        .from("users")
        .select("Name, Mobile")
        .eq("User ID", inventory["Driver ID"])
        .maybeSingle()
      if (driverUser) {
        movementDoneBy = driverUser.Name + " - " + driverUser.Mobile
      }
      movementNote = "أكّدها بالمستودع: " + (doneBy || "")
    }

        const updateResult = await supabase
      .from("express_inventory")
      .update({
        "Zone": standCode,
        "Status": "Sorting",
        "Driver ID": null,
        "Driver Name": null,
        "Updated Date": new Date().toISOString()
      })
      .eq("Inventory ID", inventory["Inventory ID"])

       if (updateResult.error) {
      return NextResponse.json({ error: updateResult.error.message }, { status: 500 })
    }

    const receivingUpdateResult = await supabase
      .from("express_receiving")
       .update({
       "Status": "Sorting"
      })
      .eq("Receiving ID", order["Receiving ID"])

    if (receivingUpdateResult.error) {
      return NextResponse.json({ error: receivingUpdateResult.error.message }, { status: 500 })
    }

    const movementResult = await supabase
      .from("express_stock_movements")
      .insert([
        {
          "Shipment Number": shipmentNumber,
          "Receiving ID": order["Receiving ID"],
          "From Location": fromLocation,
          "To Location": toLocation,
          "Quantity Moved": order["Quantity"],
          "Movement Type": movementType,
          "Done By": movementDoneBy,
          "Note": movementNote
        }
      ])

    if (movementResult.error) {
      return NextResponse.json({ error: movementResult.error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      movementType: movementType,
      order: {
        "Shipment Number": order["Shipment Number"],
        "Customer Name": order["Customer Name"],
        "Area": order["Area"],
        "Quantity": order["Quantity"]
      }
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
