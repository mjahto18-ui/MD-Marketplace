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
      .from("express_stands")
      .select("*")
      .order("Stand Number")

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, stands: data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function POST(req) {
  try {
    const supabase = getSupabase()
    const body = await req.json()

    if (!body["Name"]) {
      return NextResponse.json({ error: "ناقص اسم الستاند" }, { status: 400 })
    }

    const { data, error } = await supabase
      .from("express_stands")
      .insert([{ "Name": body["Name"], "Status": "Active" }])
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, stand: data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function PATCH(req) {
  try {
    const supabase = getSupabase()
    const body = await req.json()

    if (!body["Stand ID"] || !body["Status"]) {
      return NextResponse.json({ error: "ناقص الستاند او الحالة" }, { status: 400 })
    }

    const { data, error } = await supabase
      .from("express_stands")
      .update({ "Status": body["Status"] })
      .eq("Stand ID", body["Stand ID"])
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, stand: data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
