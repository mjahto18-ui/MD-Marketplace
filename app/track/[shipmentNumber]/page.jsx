"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"

export default function TrackResultPage() {
  const params = useParams()
  const shipmentNumber = params.shipmentNumber

  const [data, setData] = useState(null)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    async function loadParcel() {
      const res = await fetch("/api/track/" + shipmentNumber)

      if (res.status === 404) {
        setNotFound(true)
        return
      }

      const result = await res.json()
      setData(result)
    }

    loadParcel()
  }, [shipmentNumber])

  if (notFound) {
    return (
      <div dir="rtl" className="p-4 max-w-md mx-auto text-center">
        <h1 className="text-2xl font-black mb-3">404</h1>
        <p>الصفحة مش موجودة</p>
      </div>
    )
  }

  if (!data) {
    return (
      <div dir="rtl" className="p-4 max-w-md mx-auto text-center">
        عم نفتش عالطرد...
      </div>
    )
  }

  const parcel = data.parcel

  if (!data.isAdmin) {
    return (
      <div dir="rtl" className="p-4 max-w-md mx-auto">
        <h1 className="text-2xl font-black mb-4">تتبع الطرد</h1>

        <div className="border rounded p-4 space-y-2">
          <p>رقم الشحنة: {parcel["Shipment Number"]}</p>
          <p>المنطقة: {parcel["Area"]}</p>
          <p>الكمية: {parcel["Quantity"]} قطعة</p>
          <p className="font-black">الحالة: {parcel["Status"]}</p>
        </div>
      </div>
    )
  }

  return (
    <div dir="rtl" className="p-4 max-w-2xl mx-auto">
      <h1 className="text-2xl font-black mb-4">تفاصيل الطرد</h1>

      <div className="space-y-1">
        <p>رقم الشحنة: {parcel["Shipment Number"]}</p>
        <p>رقم الوصل: {parcel["Receipt Number"]}</p>
        <p>من التاجر: {data.trader?.["Name"]} - {data.trader?.["Phone 1"]}</p>
        <p>إلى: {parcel["Customer Name"]} - {parcel["Customer Phone"]}</p>
        <p>العنوان: {parcel["Area"]} - {parcel["Customer Address"]}</p>
        <p>المحتوى: {parcel["Items Description"]}</p>
        <p>ملاحظة الشحن: {parcel["Note"]}</p>
        <p>ملاحظة الكشف: {parcel["Inspection Note"]}</p>
        <p>الكمية: {parcel["Quantity"]} قطعة</p>
        <p>الوزن الفعلي: {parcel["Weight Actual"]}</p>
        <p>قابل للكسر: {parcel["Fragile"]}</p>
        <p>قيمة الأوردر بلا توصيل: {parcel["Order Value"]}</p>
        <p>كلفة التوصيل: {parcel["Delivery Cost"]}</p>
        <p>المبلغ المطلوب: {parcel["COD Amount"]} {parcel["COD Currency"]}</p>
        <p className="font-black">الحالة: {parcel["Status"]}</p>
        {data.inventory && <p>بالمستودع: {data.inventory["Status"]}</p>}
      </div>

      <h2 className="text-xl font-black mt-6 mb-2">الحركات</h2>
      <div className="space-y-2">
        {data.movements.map(function (movement, index) {
          return (
            <div key={index} className="border rounded p-3">
              <p>{movement["Movement Type"]}: من {movement["From Location"]} إلى {movement["To Location"]}</p>
              <p>الكمية: {movement["Quantity Moved"]} - عملها: {movement["Done By"]}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
