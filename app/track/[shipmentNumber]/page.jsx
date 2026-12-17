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
    const statusText = {
      "In Warehouse": "بالمستودع",
      "With Driver": "عم يتحضّر للتسليم",
      "Out for Delivery": "خرج للتسليم"
    }[parcel["Status"]] || parcel["Status"]

    const outForDelivery = parcel["Status"] === "Out for Delivery"

    return (
      <div dir="rtl" className="min-h-screen bg-neutral-100 p-4">
        <div className="max-w-md mx-auto bg-white rounded-3xl shadow-lg overflow-hidden">
          <div className="bg-black text-white p-5 flex items-center justify-between">
            <div>
              <div className="font-black text-xl">MD Express</div>
              <div className="text-sm text-neutral-300">{parcel["Shipment Number"]}</div>
            </div>
            <img src="/logo.png" alt="MD Marketplace" style={{ width: "52px", height: "auto" }} />
          </div>

          <div className="p-5">
            <div className="text-center py-3">
              <div className="text-sm text-neutral-500">حالة الطرد</div>
              <div className="font-black text-3xl mt-1">{statusText}</div>
            </div>

            <div className="flex items-center gap-2 my-5">
              <div className="flex-1 text-center">
                <div className="h-2 rounded-full bg-amber-500"></div>
                <div className="text-xs mt-2 font-bold">بالمستودع</div>
              </div>
              <div className="flex-1 text-center">
                <div className={outForDelivery ? "h-2 rounded-full bg-amber-500" : "h-2 rounded-full bg-neutral-200"}></div>
                <div className="text-xs mt-2 font-bold">خرج للتسليم</div>
              </div>
              <div className="flex-1 text-center">
                <div className="h-2 rounded-full bg-neutral-200"></div>
                <div className="text-xs mt-2 font-bold">تسلّم</div>
              </div>
            </div>

            <div className="divide-y">
              <div className="flex justify-between py-3">
                <span className="text-neutral-500">من</span>
                <span className="font-black">{parcel["From"]}</span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-neutral-500">المنطقة</span>
                <span className="font-black">{parcel["Area"]}</span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-neutral-500">الكمية</span>
                <span className="font-black">{parcel["Quantity"]} قطعة</span>
              </div>
              {parcel["Driver Name"] && (
                <div className="flex justify-between py-3">
                  <span className="text-neutral-500">السائق</span>
                  <span className="font-black">{parcel["Driver Name"]}</span>
                </div>
              )}
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center mt-4">
              <div className="text-sm text-neutral-500">المبلغ المطلوب عند التسليم</div>
              <div className="font-black text-2xl mt-1">
                {parcel["COD Amount"]} {parcel["COD Currency"] === "USD" ? "$" : "ل.ل"}
              </div>
            </div>

            <div className="text-center text-sm text-neutral-500 mt-5">
              للمراجعة يرجى التواصل على الرقم 81169919
            </div>
          </div>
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
