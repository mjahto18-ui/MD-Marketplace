import { createClient } from "@supabase/supabase-js"
export const dynamic = "force-dynamic"

export async function GET() {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  const { data, error } = await supabase
    .from('sub_categories')
    .select('id, "Category ID", "Sub Category Name"')
    .order('id', { ascending: true })
  if (error) return Response.json({ success: false, data: [], error: error.message })

  const { data: categoriesData } = await supabase
    .from('categories')
    .select('"Category ID", "Category Name"')

  const categoryNameById = {}
  ;(categoriesData || []).forEach((category) => {
    categoryNameById[String(category['Category ID'])] = category['Category Name']
  })

  const dataWithCategoryName = (data || []).map((sub) => ({
    ...sub,
    categoryName: categoryNameById[String(sub['Category ID'])] || ''
  }))

  return Response.json({ success: true, data: dataWithCategoryName })
}
