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

    const { data, error } = await supabase
      .from("express_traders")
      .select("*")
      .order("Name")

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, traders: data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function POST(req) {
  try {
    const supabase = getSupabase()
    const body = await req.json()

    if (!body["Name"] || !body["Type"] || !body["Contact Person"] || !body["Phone 1"]) {
      return NextResponse.json(
        { error: "ناقص الاسم او النوع او المسؤول او التلفون" },
        { status: 400 }
      )
    }

    const { data, error } = await supabase
      .from("express_traders")
      .insert([
        {
          "Name": body["Name"],
          "Type": body["Type"],
          "Has Registration": body["Has Registration"] || "No",
          "Registration Number": body["Registration Number"] || null,
          "Contact Person": body["Contact Person"],
          "Phone 1": body["Phone 1"],
          "Phone 2": body["Phone 2"] || null,
          "Address": body["Address"] || null,
          "Area": body["Area"] || null,
          "Lat": body["Lat"] ? Number(body["Lat"]) : null,
          "Lng": body["Lng"] ? Number(body["Lng"]) : null,
          "Payment Method": body["Payment Method"] || null,
          "Payment Agreement": body["Payment Agreement"] || null,
          "Agreement Note": body["Agreement Note"] || null,
          "Status": "Active"
        }
      ])
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, trader: data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function PATCH(req) {
  try {
    const supabase = getSupabase()
    const body = await req.json()

    if (!body["Trader ID"] || !body["Status"]) {
      return NextResponse.json({ error: "ناقص التاجر او الحالة" }, { status: 400 })
    }

    const { data, error } = await supabase
      .from("express_traders")
      .update({ "Status": body["Status"] })
      .eq("Trader ID", body["Trader ID"])
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, trader: data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
