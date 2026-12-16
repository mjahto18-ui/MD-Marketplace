"use client"
export const dynamic = "force-dynamic";
import { useEffect, useState } from "react"
import { createClient } from "@supabase/supabase-js"
import Link from "next/link"
import { QRCodeSVG } from "qrcode.react"
import BackToDashboard from "@/components/BackToDashboard"

export default function TodayOrdersPage() {
  const [orders, setOrders] = useState([])
  const [names, setNames] = useState({ customers: {}, areas: {}, drivers: {} })
  const [printOrder, setPrintOrder] = useState(null)
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )

  useEffect(() => { fetchOrders() }, [])

  const fetchOrders = async () => {
    const today = new Date()
    today.setHours(0,0,0,0)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate()+1)

    const { data } = await supabase
    .from('order_requuest')
    .select('*')
    .gte('Request Date', today.toISOString())
    .lt('Request Date', tomorrow.toISOString())
    .order('Request Date', { ascending: false })

    setOrders(data || [])

    const [cRes, aRes, uRes] = await Promise.all([
  supabase.from('customers').select('*'),
  supabase.from('areas').select('*'),
  supabase.from('users').select('*')
])
    const cMap = {}; cRes.data?.forEach(c => cMap[c['Customer ID']] = c['Name'])
    const aMap = {}; aRes.data?.forEach(a => aMap[a['Area ID'] || a['ID']] = a['Area Name'])
    const dMap = {}; uRes.data?.forEach(u => { if(u['Related ID']) dMap[u['Related ID']] = u['Name'] })
    setNames({ customers: cMap, areas: aMap, drivers: dMap })
  }

  // === دولار للعرض بس - متل صفحة التفاصيل - قسمة على 90000 ===
  const toDollar = (lbp) => {
    const v = Number(lbp || 0) / 90000;
    return Number.isInteger(v) ? String(v) : v.toFixed(2);
  };

  const formatDate = (d)=>{
    if(!d) return '-'
    try{
      const dt = new Date(d);
      return dt.toLocaleDateString('ar-LB') + ' ' + dt.toLocaleTimeString('ar-LB',{hour:'2-digit', minute:'2-digit'})
    }catch{ return String(d).slice(0,16) }
  }

  // === تحضير بيانات الطباعة 10*15 للطلب المختار ===
  const customerNameForPrint = printOrder ? (names.customers[printOrder['customer ID']] || 'زبون') : ''
  const areaNameForPrint = printOrder ? (names.areas[printOrder['Area']] || '-') : ''
  const driverNameForPrint = printOrder ? (names.drivers[printOrder['Assigned Driver']] || 'مش محدد') : ''
  const fullNoteForPrint = String(printOrder?.['Note'] || '')
  const shortNoteForPrint = fullNoteForPrint.split('|')[0].replace('طلب خاص:', '').trim()
  const customerNoteMatchForPrint = fullNoteForPrint.match(/ملاحظات الزبون:\s*([^|]*)/)
  const customerNoteOnlyForPrint = customerNoteMatchForPrint ? customerNoteMatchForPrint[1].trim() : ''
  const invoiceLinkForPrint = printOrder ? `${typeof window !== 'undefined' ? window.location.origin : ''}/invoice/${printOrder['Request ID']}` : ''

  const total = orders.reduce((s,o)=>s+parseFloat(o['Total Amount']||0),0)

  return (
    <div className="p-6">
     <style>{`
  #label-print { display: none; }
  @media print {
    @page { size: 100mm 150mm; margin: 0; }
    body * { visibility: hidden; }
    #label-print, #label-print * { visibility: visible; }
    #label-print { display: block !important; position: absolute; left: 0; top: 0; width: 100mm; background: white; padding: 4mm; }
    .no-print { display: none !important; }
  }
`}</style>
    <div className="no-print">
    <BackToDashboard />
      <h1 className="text-2xl font-bold mb-2">اوردرات اليوم - TODAY() - {orders.length}</h1>
      <p className="text-sm text-gray-500 mb-6">DATE([Request Date])=TODAY() - مجموع: {total.toFixed(2)} $</p>
      
      <div className="grid gap-4">
        {orders.map(order => {
          const driverName = names.drivers[order['Assigned Driver']] || 'مش محدد'
          const customerName = names.customers[order['customer ID']] || 'زبون'
          const areaName = names.areas[order['Area']] || '-'
          const time = new Date(order['Request Date']).toLocaleTimeString('ar-LB',{hour:'2-digit',minute:'2-digit'})
          return (
            <div key={order['Request ID']} className="bg-white p-4 rounded-lg shadow border-l-4 border-l-green-500 flex justify-between">
              <div>
                <div className="font-bold">#{order['Request ID']} - {customerName} <span className="text-xs text-gray-400">{time}</span></div>
                <div className="text-sm text-gray-500">{areaName} - {order['Total Amount']} - {order['Approval Status']}</div>
                <div className="text-xs mt-1">{order['Delivery Adress']} | {order['Mobile']} | <span className="bg-blue-100 px-2 py-0.5 rounded">🚚 {driverName}</span> <span className="bg-gray-100 px-2 py-0.5 rounded ml-1">{order['Delivery Status']}</span></div>
              </div>
              <div className="flex flex-col gap-2 shrink-0 ml-2">
                <Link href={`/admin/active-orders/${order['Request ID']}`} className="bg-gray-100 text-center px-3 py-1 rounded text-xs font-bold">فتح التفاصيل</Link>
                <button onClick={() => { setPrintOrder(order); setTimeout(()=>window.print(), 100); }} className="bg-black text-white px-3 py-1 rounded text-xs font-bold">🖨 طباعة 10*15</button>
              </div>
            </div>
          )
        })}
        {orders.length === 0 && <p className="text-gray-500 text-center py-10">ما في اوردرات اليوم 👌</p>}
      </div>
    </div>

      {/* === طباعة 10*15 - نفس اللي بصفحة التفاصيل === */}
      {printOrder && (
        <div id="label-print">
          <div style={{ textAlign: 'center', borderBottom: '1px solid #000', paddingBottom: '4px', marginBottom: '6px' }}>
            <img src="/logo.png" alt="MD Marketplace" style={{ width: '32px', height: '32px', objectFit: 'contain', margin: '0 auto' }} />
            <div style={{ fontWeight: '900', fontSize: '14px' }}>MD Marketplace</div>
            <div style={{ fontWeight: '800', fontSize: '13px' }}>فاتورة #{String(printOrder['Request ID']).slice(0, 8)}</div>
            <div style={{ fontSize: '10px', color: '#555' }}>{formatDate(printOrder['Request Date'])}</div>
          </div>
          <div style={{ fontSize: '12px', lineHeight: '1.5' }}>
            <div><span>الزبون: </span><b>{customerNameForPrint}</b></div>
            <div><span>المنطقة: </span><b>{areaNameForPrint}</b></div>
            <div><span>العنوان: </span><b>{printOrder['Delivery Adress']}</b></div>
            <div><span>هاتف: </span><b dir="ltr">{printOrder['Mobile']}</b></div>
            <div><span>السائق: </span><b>{driverNameForPrint}</b></div>
          </div>
          {shortNoteForPrint && (
            <div style={{ fontSize: '10px', lineHeight: '1.4', marginTop: '6px', borderTop: '1px dashed #999', paddingTop: '4px' }}>
              <div style={{ fontWeight: '800' }}>📝 الملاحظة:</div>
              <div>{shortNoteForPrint}</div>
              {customerNoteOnlyForPrint && customerNoteOnlyForPrint !== 'لا يوجد' && (<div>ملاحظة الزبون: {customerNoteOnlyForPrint}</div>)}
            </div>
          )}
          <div style={{ textAlign: 'center', fontWeight: '900', fontSize: '15px', marginTop: '8px', borderTop: '1px solid #000', borderBottom: '1px solid #000', padding: '6px 0' }}>
            <div>الإجمالي: {printOrder['Total Amount']} ل.ل</div>
            <div style={{ fontSize: '11px', color: '#555' }}>≈ ${toDollar(printOrder['Total Amount'])}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', marginTop: '8px', width: '100%' }}>
            <QRCodeSVG value={invoiceLinkForPrint} size={150} />
            <div style={{ fontSize: '11px', fontWeight: '800', marginTop: '4px', textAlign: 'center' }}>امسح للفاتورة الكاملة</div>
            <div style={{ fontSize: '8px', color: '#777', textAlign: 'center' }}>MD Marketplace - فاتورة الكترونية</div>
          </div>
        </div>
      )}
    </div>
  )
}
