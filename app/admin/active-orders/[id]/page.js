"use client"
export const dynamic = "force-dynamic";
import { useEffect, useState } from "react"
import { createClient } from "@supabase/supabase-js"
import { useParams } from "next/navigation"
import Link from "next/link"
import { QRCodeSVG } from "qrcode.react"

export default function OrderDetailPage() {
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [details, setDetails] = useState([])
  const [names, setNames] = useState({ customers: {}, products: {}, stores: {}, areas: {}, drivers: {}, users: {} })
    // === دولار للعرض بس - قسمة من قلب الصفحة - على 90000 ===
  const toDollar = (lbp) => {
    const v = Number(lbp || 0) / 90000;
    return Number.isInteger(v) ? String(v) : v.toFixed(2);
  };

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )

  useEffect(() => {
    if(id) fetchOrder()
  }, [id])

  const fetchOrder = async () => {
    const { data: orderData } = await supabase
  .from('order_requuest')
  .select('*')
  .eq('Request ID', id)
  .single()
    if(!orderData) return
    setOrder(orderData)

    const { data: detailsData } = await supabase
  .from('order_details')
  .select('*')
  .eq('Request ID', orderData['Request ID'] || id)
    setDetails(detailsData || [])

    if(!detailsData?.length &&!orderData) return

    // ✅ جيب بس المنتجات والمتاجر يلي بهالاوردر - مو كل الجدول
    const productIds = [...new Set((detailsData||[]).map(d=> String(d['Product ID']).trim()))].filter(Boolean)
    const storeIds = [...new Set((detailsData||[]).map(d=> String(d['Store ID']).trim()))].filter(Boolean)
    const customerId = String(orderData['customer ID'] || orderData['Customer ID'] || '').trim()
    const areaId = String(orderData['Area'] || '').trim()
    const assignedDriver = String(orderData['Assigned Driver'] || '').trim()

    const [customersRes, productsRes, storesRes, areasRes, usersRes, driversRes] = await Promise.all([
      customerId? supabase.from('customers').select('*').eq('Customer ID', customerId).maybeSingle() : { data: null },
      productIds.length? supabase.from('products').select('*').in('Product ID', productIds) : { data: [] },
      storeIds.length? supabase.from('stores').select('"Store ID", "Store Name"').in('Store ID', storeIds) : { data: [] },
      areaId? supabase.from('areas').select('*').eq('Area ID', areaId).maybeSingle() : { data: null },
      assignedDriver? supabase.from('users').select('*').eq('Related ID', assignedDriver).maybeSingle() : { data: null },
      assignedDriver? supabase.from('drivers').select('*').eq('Driver ID', assignedDriver).maybeSingle() : { data: null },
    ])

    const pMap = {}
    productsRes.data?.forEach(p=>{
      pMap[String(p['Product ID']).trim()] = p['Products Name'] || p['Product Name'] || p['Name']
    })
    const sMap = {}
    storesRes.data?.forEach(s=>{
      sMap[String(s['Store ID']).trim()] = s['Store Name']
    })

    const cMap = {}
    if(customersRes.data){
      cMap[customerId] = customersRes.data['Name'] || customersRes.data['Customer Name'] || customerId
    }

    const aMap = {}
    if(areasRes.data){
      aMap[areaId] = areasRes.data['Area Name'] || areasRes.data['Name'] || areaId
    }

    const dMap = {}
    const uMap = {}
    if(usersRes.data){
      uMap[assignedDriver] = usersRes.data['Name'] || usersRes.data['User'] || assignedDriver
    }
    if(driversRes.data){
      dMap[assignedDriver] = driversRes.data['Driver Name'] || driversRes.data['Name'] || assignedDriver
    }

    setNames({
      customers: cMap,
      products: pMap,
      stores: sMap,
      areas: aMap,
      users: uMap,
      drivers: dMap,
      customerRow: customersRes.data,
      areaRow: areasRes.data,
      userRow: usersRes.data,
      driverRow: driversRes.data,
    })
  }

  if (!order) return <div className="p-6">Loading... {id}</div>

  const totalQty = details.reduce((sum, d) => sum + Number(d['Qty'] || 0), 0)
  const totalLineTotal = details.reduce((sum, d) => sum + Number(d['Line Total'] || 0), 0)
  const totalWeight = details.reduce((sum, d) => sum + Number(d['Line Weight'] || d['Qty'] || 0), 0)
  const itemsCost = details.reduce((sum, d) => sum + Number(d['Line Total'] || 0), 0)
  const deliveryFee = Number(order['Delivery Fee'] || 0)
  const totalAmount = Number(order['Total Amount'] || 0) || itemsCost + deliveryFee

  const customerName = names.customers[order['customer ID']] || names.customers[order['Customer ID']] || order['customer ID'] || '-'
  const areaName = names.areas[order['Area']] || order['Area'] || '-'
  const driverName = names.users[order['Assigned Driver']] || names.drivers[order['Assigned Driver']] || order['Assigned Driver'] || 'لم يتم التعيين'
  const customerMobile = names.customerRow?.['Mobile'] || order['Mobile'] || '-'

  const formatDate = (d)=>{
    if(!d) return '-'
    try{
      const dt = new Date(d);
      return dt.toLocaleDateString('ar-LB') + ' ' + dt.toLocaleTimeString('ar-LB',{hour:'2-digit', minute:'2-digit'})
    }catch{
      return String(d).split('T')[0] + ' ' + String(d).split('T')[1]?.slice(0,5) || String(d).slice(0,16)
    }
  }

  // --- واتساب - فاتورة الكترونية - لينك ---
  const cleanWa = (num)=>{
    if(!num) return ''
    let n = String(num).replace(/[^0-9]/g,'')
    if(n.startsWith('00961')) n = n.slice(2)
    if(n.startsWith('961')) return n
    if(n.startsWith('0')) n = n.slice(1) // 03 -> 3
    if(n.length === 8) return '961' + n
    return n
  }

    const waNumber = cleanWa(names.customerRow?.['WhatsApp'] || names.customerRow?.['WhatsApp Number'] || customerMobile)

  // --- للطباعة 10*15 فقط - تنظيف الملاحظة ---
  const fullNote = String(order['Note'] || '')
  const shortNote = fullNote.split('|')[0].replace('طلب خاص:', '').trim()
  const customerNoteMatch = fullNote.match(/ملاحظات الزبون:\s*([^|]*)/)
  const customerNoteOnly = customerNoteMatch ? customerNoteMatch[1].trim() : ''
  const showCustomerNote = customerNoteOnly && customerNoteOnly !== 'لا يوجد'
  const invoiceLinkForPrint = typeof window !== 'undefined' ? `${window.location.origin}/invoice/${order['Request ID']}` : `/invoice/${order['Request ID']}`

  const handleShareWhatsApp = ()=>{
    if(!waNumber){
      alert('ما عندو رقم واتساب - هيدا الزبون')
      return
    }
    const invoiceLink = `${window.location.origin}/invoice/${order['Request ID']}`
     const text = `مرحبا ${customerName} ❤\nفاتورتك من MD Marketplace - #${String(order['Request ID']).slice(0,8)}\nالاجمالي: ${totalAmount} ل.ل (≈ $${toDollar(totalAmount)})\nتفاصيل فاتورتك الالكترونية:\n${invoiceLink}`
    window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`, '_blank')
  }

  return (
    <div className="min-h-screen bg-gray-50">
     <style>{`
  #label-print { display: none; }
  @media print {
    @page { size: 100mm 150mm; margin: 0; }
    body * { visibility: hidden; }
    #label-print, #label-print * { visibility: visible; }
    #label-print { display: block !important; position: absolute; left: 0; top: 0; width: 100mm; background: white; padding: 4mm; }
    #invoice-print { display: none !important; }
    .no-print { display: none !important; }
  }
`}</style>

      <div className="p-6 max-w-2xl mx-auto">
        <div className="no-print flex justify-between items-center mb-4 gap-2">
          <Link href="/admin/active-orders" className="text-blue-600">← Back</Link>
          <div className="flex gap-2">
            <button onClick={handleShareWhatsApp} disabled={!waNumber} className="bg-[#25D366] text-white px-5 py-2 rounded-full font-bold hover:bg-[#1eb856] disabled:opacity-50 disabled:cursor-not-allowed text-sm">💬 واتساب للزبون - فاتورة الكترونية</button>
            <button onClick={()=>window.print()} className="bg-black text-white px-6 py-2 rounded-full font-bold hover:bg-gray-800">🖨 طباعة الفاتورة / PDF</button>
          </div>
        </div>

    <div id="label-print">
  <div style={{ textAlign: 'center', borderBottom: '1px solid #000', paddingBottom: '4px', marginBottom: '6px' }}>
    <img src="/logo.png" alt="MD Marketplace" style={{ width: '32px', height: '32px', objectFit: 'contain', margin: '0 auto' }} />
    <div style={{ fontWeight: '900', fontSize: '14px' }}>MD Marketplace</div>
    <div style={{ fontWeight: '800', fontSize: '13px' }}>فاتورة #{String(order['Request ID']).slice(0, 8)}</div>
    <div style={{ fontSize: '10px', color: '#555' }}>{formatDate(order['Request Date'] || order['Cerated Date'])}</div>
  </div>

  <div style={{ fontSize: '12px', lineHeight: '1.5' }}>
    <div><span>الزبون: </span><b>{customerName}</b></div>
    <div><span>المنطقة: </span><b>{areaName}</b></div>
    <div><span>العنوان: </span><b>{order['Delivery Adress']}</b></div>
    <div><span>هاتف: </span><b dir="ltr">{customerMobile}</b></div>
  </div>

  {shortNote && (
    <div style={{ fontSize: '10px', lineHeight: '1.4', marginTop: '6px', borderTop: '1px dashed #999', paddingTop: '4px' }}>
      <div style={{ fontWeight: '800' }}>📝 الملاحظة:</div>
      <div>{shortNote}</div>
      {showCustomerNote && (
        <div>ملاحظة الزبون: {customerNoteOnly}</div>
      )}
    </div>
  )}

  <div style={{ textAlign: 'center', fontWeight: '900', fontSize: '15px', marginTop: '8px', borderTop: '1px solid #000', borderBottom: '1px solid #000', padding: '6px 0' }}>
    <div>الإجمالي: {totalAmount} ل.ل</div>
    <div style={{ fontSize: '11px', color: '#555' }}>≈ ${toDollar(totalAmount)}</div>
  </div>

    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', marginTop: '8px', width: '100%' }}>
    <QRCodeSVG value={invoiceLinkForPrint} size={150} />
    <div style={{ fontSize: '11px', fontWeight: '800', marginTop: '4px', textAlign: 'center' }}>امسح للفاتورة الكاملة</div>
    <div style={{ fontSize: '8px', color: '#777', textAlign: 'center' }}>MD Marketplace - فاتورة الكترونية</div>
  </div>
</div>

        <div id="invoice-print">
          <div className="bg-white p-6 rounded-lg shadow border mb-6 print:shadow-none print:border">
            <div className="flex justify-between items-start mb-4 border-b pb-4">
              <div>
                <h1 className="text-2xl font-bold">فاتورة #{String(order['Request ID']).slice(0,8)}</h1>
                <p className="text-gray-500 text-sm mt-1">التاريخ: {formatDate(order['Request Date'] || order['Cerated Date'])}</p>
                <p className="text- text-gray-400 mt-1">#{order['Request ID']}</p>
              </div>
              {/* اللوغو الرسمي - بدال MD */}
              <div className="text-right shrink-0">
                <img src="/logo.png" alt="MD Marketplace" className="w-16 h-16 object-contain ml-auto" />
                <div className="text- text-gray-500 text-center mt-1">MD Marketplace</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="space-y-3">
                <div className="flex justify-between border-b py-2"><span className="text-gray-500">الزبون</span><span className="font-bold">{customerName}</span></div>
                <div className="flex justify-between border-b py-2"><span className="text-gray-500">المنطقة</span><span className="font-medium">{areaName}</span></div>
                <div className="flex justify-between border-b py-2"><span className="text-gray-500">العنوان</span><span className="font-medium truncate max-w-">{order['Delivery Adress']}</span></div>
                <div className="flex justify-between border-b py-2"><span className="text-gray-500">هاتف</span><span className="font-medium">{customerMobile}</span></div>
                <div className="flex justify-between border-b py-2"><span className="text-gray-500">السائق</span><span className="font-bold text-blue-600">{driverName}</span></div>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between border-b py-2"><span className="text-gray-500">حالة الموافقة</span><span className="font-medium">{order['Approval Status']}</span></div>
                <div className="flex justify-between border-b py-2"><span className="text-gray-500">حالة التوصيل</span><span className="font-medium">{order['Delivery Status']}</span></div>
                <div className="flex justify-between border-b py-2"><span className="text-gray-500">اجمالي الكمية</span><span className="font-bold">{totalQty}</span></div>
                <div className="flex justify-between border-b py-2"><span className="text-gray-500">اجمالي الوزن</span><span className="font-bold text-blue-600">{totalWeight}</span></div>
                <div className="flex justify-between border-b py-2"><span className="text-gray-500">رسوم التوصيل</span><span className="font-bold">{deliveryFee} ل.ل <span className="text-gray-500 text-xs">≈ ${toDollar(deliveryFee)}</span></span></div>
              </div>
            </div>
                {/* Note - دايماً - بالقسم الأول - سبيسيال و عادي - برا الـ grid - مش جواتو */}
<div className="mt-4 bg-yellow-50 border border-yellow-200 p-3 rounded-xl">
  <div className="font-bold text-yellow-700 text-sm mb-1">📝 ملاحظة - Note:</div>
  <div className="text-sm text-gray-800 leading-relaxed">{order['Note'] || 'لا يوجد ملاحظات'}</div>
</div>
              <div className="flex justify-between items-center mt-4 bg-gray-50 p-3 rounded-xl print:bg-gray-100">
              <span className="font-bold">الاجمالي النهائي (بضاعة + توصيل)</span>
              <span className="font-black text-lg">{totalAmount} ل.ل <span className="text-gray-500 text-sm font-bold">≈ ${toDollar(totalAmount)}</span></span>
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow border print:shadow-none print:border">
            <h2 className="font-bold mb-4">تفاصيل البضاعة ({details.length}) - مع اسم المتجر</h2>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr className="text-gray-500 text-xs">
                  <th className="p-3 text-right">اسم المنتج</th>
                  <th className="p-3 text-right">المتجر</th>
                  <th className="p-3 text-center">الكمية</th>
                  <th className="p-3 text-center">سعر القطعة</th>
                  <th className="p-3 text-left">الاجمالي</th>
                </tr>
              </thead>
              <tbody>
                {details.map(d => {
                  const productName = names.products[String(d['Product ID']).trim()] || d['Product ID']
                  const storeName = names.stores[String(d['Store ID']).trim()] || d['Store ID']
                  return (
                    <tr key={d['Detail ID']} className="border-b hover:bg-gray-50">
                      <td className="p-3 font-medium">{productName}</td>
                      <td className="p-3 text-gray-600">{storeName}</td>
                      <td className="p-3 text-center">{d['Qty']}</td>
                      <td className="p-3 text-center">{d['Unit Price']} <div className="text- text-gray-500">≈ ${toDollar(d['Unit Price'])}</div></td>
                      <td className="p-3 text-left font-bold">{d['Line Total']} <div className="text- text-gray-500 font-normal">≈ ${toDollar(d['Line Total'])}</div></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
               <div className="mt-4 flex justify-between font-bold border-t pt-3">
              <span>المجموع (بضاعة: {itemsCost} + توصيل: {deliveryFee})</span>
              <span>{totalAmount} ل.ل <span className="text-gray-500 text-sm">≈ ${toDollar(totalAmount)}</span></span>
            </div>
          </div>

          <div className="hidden print:block mt-10 text-center text-xs text-gray-500 border-t pt-4">
            MD Marketplace - فاتورة الكترونية - {new Date().toLocaleString('ar-LB')}
          </div>
        </div>
      </div>
    </div>
  )
}
