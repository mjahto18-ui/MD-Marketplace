"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"

export default function TrackResultPage() {
  const params = useParams()
  const shipmentNumber = params.shipmentNumber

  const [data, setData] = useState(null)
  const [notFound, setNotFound] = useState(false)

    function goBack() {
    if (window.history.length > 1) {
      window.history.back()
    } else {
      window.location.href = data?.isAdmin ? "/admin/express" : "/shop"
    }
  }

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
      "Received": "استلام شركة الشحن",
      "In Warehouse": "تأكيد محتوى الطرد",
      "Sorting": "قيد التجهيز",
      "With Driver": "خرج للتسليم",
      "Delivered": "تسلّم",
      "Returned": "مرتجع للتاجر"
    }[parcel["Status"]] || parcel["Status"]
    const outForDelivery = parcel["Status"] === "With Driver" || parcel["Status"] === "Delivered"
    const delivered = parcel["Status"] === "Delivered"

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
                <div className="text-xs mt-2 font-bold">قيد التجهيز</div>
              </div>
              <div className="flex-1 text-center">
                <div className={outForDelivery ? "h-2 rounded-full bg-amber-500" : "h-2 rounded-full bg-neutral-200"}></div>
                <div className="text-xs mt-2 font-bold">خرج للتسليم</div>
              </div>
              <div className="flex-1 text-center">
                <div className={delivered ? "h-2 rounded-full bg-amber-500" : "h-2 rounded-full bg-neutral-200"}></div>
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
               <div className="grid grid-cols-2 gap-3 mt-4">
               <button onClick={goBack} className="bg-black text-yellow-400 font-black py-3 rounded-2xl text-center">
                رجوع
              </button>
              <a href="https://wa.me/96181169919" target="_blank" className="bg-green-600 text-white font-black py-3 rounded-2xl text-center">
                واتساب
              </a>
            </div>
          </div>
        </div>
      </div>
    )
  }

   const statusText = {
    "Received": "استلمناه",
    "In Warehouse": "بالمستودع",
    "Sorting": "عالستاند",
    "With Driver": "مع السائق",
    "Delivered": "تسلّم",
    "Returned": "رجع",
    "Rejected": "مرفوض"
  }[parcel["Status"]] || parcel["Status"]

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
            {parcel["Receipt Number"] && (
              <div className="text-sm text-neutral-500 mt-1">رقم الوصل: {parcel["Receipt Number"]}</div>
            )}
          </div>

          <div className="font-black mt-4 mb-1">من</div>
          <div className="divide-y border rounded-2xl px-4">
            <div className="flex justify-between py-3">
              <span className="text-neutral-500">التاجر</span>
              <span className="font-black">{data.trader?.["Name"]}</span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-neutral-500">هاتف التاجر</span>
              <span className="font-black" dir="ltr">{data.trader?.["Phone 1"]}</span>
            </div>
          </div>

          <div className="font-black mt-5 mb-1">إلى</div>
          <div className="divide-y border rounded-2xl px-4">
            <div className="flex justify-between py-3">
              <span className="text-neutral-500">العميل</span>
              <span className="font-black">{parcel["Customer Name"]}</span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-neutral-500">هاتف العميل</span>
              <span className="font-black" dir="ltr">{parcel["Customer Phone"]}</span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-neutral-500">العنوان</span>
              <span className="font-black">{parcel["Area"]} - {parcel["Customer Address"]}</span>
            </div>
          </div>

          <div className="font-black mt-5 mb-1">محتوى الطرد</div>
          <div className="divide-y border rounded-2xl px-4">
            <div className="flex justify-between py-3">
              <span className="text-neutral-500">نوع البضاعة</span>
              <span className="font-black">{parcel["Items Description"]}</span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-neutral-500">الكمية</span>
              <span className="font-black">{parcel["Quantity"]} قطعة</span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-neutral-500">الوزن الفعلي</span>
              <span className="font-black">{parcel["Weight Actual"]}</span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-neutral-500">قابل للكسر</span>
              <span className="font-black">{parcel["Fragile"] === "Yes" ? "ايه" : "لا"}</span>
            </div>
            {parcel["Note"] && (
              <div className="flex justify-between py-3">
                <span className="text-neutral-500">ملاحظة الشحن</span>
                <span className="font-black">{parcel["Note"]}</span>
              </div>
            )}
            {parcel["Inspection Note"] && (
              <div className="flex justify-between py-3">
                <span className="text-neutral-500">ملاحظة الكشف</span>
                <span className="font-black">{parcel["Inspection Note"]}</span>
              </div>
            )}
          </div>

          <div className="font-black mt-5 mb-1">قيمة الاوردر</div>
          <div className="divide-y border rounded-2xl px-4">
            <div className="flex justify-between py-3">
              <span className="text-neutral-500">قيمة الأوردر بلا توصيل</span>
              <span className="font-black">{parcel["Order Value"]}</span>
            </div>
            <div className="flex justify-between py-3">
              <span className="text-neutral-500">كلفة التوصيل</span>
              <span className="font-black">{parcel["Delivery Cost"]}</span>
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center mt-4">
            <div className="text-sm text-neutral-500">المبلغ المطلوب عند التسليم</div>
            <div className="font-black text-2xl mt-1">
              {parcel["COD Amount"]} {parcel["COD Currency"] === "USD" ? "$" : "ل.ل"}
            </div>
          </div>

          <div className="font-black mt-6 mb-2">الحركات</div>
          <div className="space-y-2">
            {data.movements.map(function (movement, index) {
              return (
                <div key={index} className="border rounded-2xl p-3">
                  <p className="font-black">{movement["Movement Type"]}</p>
                  <p className="text-sm text-neutral-500">
                    من {movement["From Location"]} إلى {movement["To Location"]}
                  </p>
                  <p className="text-sm text-neutral-500">
                    الكمية: {movement["Quantity Moved"]} - عملها: {movement["Done By"]}
                  </p>
                </div>
              )
                        })}
          </div>

          <button onClick={goBack} className="w-full bg-black text-yellow-400 font-black py-3 rounded-2xl mt-5">
            رجوع
          </button>
        </div>
      </div>
    </div>
  )
}
