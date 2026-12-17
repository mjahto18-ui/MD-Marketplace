"use client"

import { useEffect, useRef, useState } from "react"
import JsBarcode from "jsbarcode"
import { QRCodeCanvas } from "qrcode.react"

export default function ExpressMainPage() {
  const [orders, setOrders] = useState([])
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("الكل")
  const [printOrder, setPrintOrder] = useState(null)
  const barcodeRef = useRef(null)

  async function loadOrders() {
    const res = await fetch("/api/admin/express/orders")
    const data = await res.json()
    if (data.orders) setOrders(data.orders)
    if (data.error) alert(data.error)
  }

  useEffect(() => {
    loadOrders()
  }, [])

  useEffect(() => {
    if (printOrder && barcodeRef.current) {
      JsBarcode(barcodeRef.current, printOrder["Shipment Number"], {
        format: "CODE128",
        width: 2,
        height: 70,
        displayValue: true,
        fontSize: 16
      })
    }
  }, [printOrder])

  function statusArabic(status) {
    if (status === "In Warehouse") return "بالمستودع"
    if (status === "Sorting") return "عم ينفرز"
    if (status === "With Driver") return "مع السائق"
    if (status === "Delivered") return "تسلّم"
    if (status === "Returned") return "رجع"
    if (status === "Received") return "استلمناه"
    if (status === "Rejected") return "مرفوض"
    return status
  }

  function amountText(order) {
    const amount = Number(order["COD Amount"] || 0)
    if (order["COD Currency"] === "LBP") {
      return amount.toLocaleString() + " ل.ل. / " + (amount / 90000).toFixed(2) + " $"
    }
    return amount + " $ / " + (amount * 90000).toLocaleString() + " ل.ل."
  }

  const filteredOrders = orders.filter(function (order) {
    const text = (
      order["Shipment Number"] + " " +
      order["Customer Name"] + " " +
      order["Customer Phone"] + " " +
      order["Trader Name"] + " " +
      (order["Area"] || "")
    ).toLowerCase()

    const matchSearch = text.includes(search.toLowerCase())
    const matchStatus = statusFilter === "الكل" || order["Inventory Status"] === statusFilter

    return matchSearch && matchStatus
  })

  return (
    <div dir="rtl" className="min-h-screen bg-neutral-100 p-4">
      <style>{`
        input, select { background: white; color: black; }
        @media print {
          .print-hide { display: none !important; }
          .print-label {
            position: absolute;
            top: -3mm;
            left: 4mm;
            width: 93mm;
            height: 148mm;
            padding: 3mm;
            border: 2px solid black;
            background: white;
            color: black;
          }
        }
      `}</style>

      <div className="max-w-2xl mx-auto print-hide">
        <div className="bg-black text-white rounded-3xl shadow-lg p-5 flex items-center justify-between mb-4">
          <div>
            <div className="font-black text-xl">MD Express</div>
            <div className="text-sm text-neutral-300">الأوردرات المستلمة</div>
          </div>
          <img src="/logo.png" alt="MD Marketplace" style={{ width: "52px", height: "auto" }} />
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <a href="/admin/express/receiving" className="bg-amber-500 text-black p-4 rounded-2xl font-black text-lg text-center">
            استلام جديد
          </a>
          <a href="/admin/express/traders" className="bg-black text-white p-4 rounded-2xl font-black text-lg text-center">
            المتاجر
          </a>
        </div>

        <div className="bg-white text-black rounded-3xl shadow-lg p-4 mb-4 space-y-3">
          <input
            className="w-full border-2 border-neutral-200 p-3 rounded-2xl"
            placeholder="دوّر برقم الشحنة او اسم الزبون او تلفونو او المتجر"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="w-full border-2 border-neutral-200 p-3 rounded-2xl font-bold"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="الكل">كل الحالات</option>
            <option value="In Warehouse">بالمستودع</option>
            <option value="Sorting">عم ينفرز</option>
            <option value="With Driver">مع السائق</option>
            <option value="Delivered">تسلّم</option>
            <option value="Returned">رجع</option>
          </select>
        </div>

        <div className="space-y-3">
          {filteredOrders.map(function (order) {
            return (
              <div key={order["Receiving ID"]} className="bg-white text-black rounded-3xl shadow-lg p-5">
                <div className="flex justify-between items-center">
                  <div className="font-black text-lg" dir="ltr">{order["Shipment Number"]}</div>
                  <div className="bg-amber-100 text-amber-800 px-3 py-1 rounded-full font-black text-sm">
                    {statusArabic(order["Inventory Status"])}
                  </div>
                </div>

                <div className="divide-y mt-2">
                  <div className="flex justify-between py-2">
                    <span className="text-neutral-500">المتجر</span>
                    <span className="font-black">{order["Trader Name"]}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-neutral-500">الزبون</span>
                    <span className="font-black">{order["Customer Name"]}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-neutral-500">التلفون</span>
                    <span className="font-black" dir="ltr">{order["Customer Phone"]}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-neutral-500">المنطقة</span>
                    <span className="font-black">{order["Area"]}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-neutral-500">المبلغ</span>
                    <span className="font-black">{amountText(order)}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-neutral-500">الكمية</span>
                    <span className="font-black">{order["Quantity"]}</span>
                  </div>
                </div>

                <button
                  onClick={() => setPrintOrder(order)}
                  className="w-full bg-black text-white p-3 rounded-2xl font-black mt-3"
                >
                  اطبع الليبل
                </button>
              </div>
            )
          })}

          {filteredOrders.length === 0 && (
            <div className="bg-white text-black rounded-3xl shadow-lg p-5 text-center font-bold">
              ما في أوردرات
            </div>
          )}
        </div>
      </div>

      {printOrder && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 print-hide" style={{ zIndex: 50 }}>
          <div className="bg-white text-black rounded-3xl p-5 w-full max-w-md">
            <div className="font-black text-lg mb-3">معاينة الليبل</div>
            <div className="space-y-3">
              <button onClick={() => window.print()} className="w-full bg-green-600 text-white p-4 rounded-2xl font-black">
                اطبع
              </button>
              <button onClick={() => setPrintOrder(null)} className="w-full border-2 border-neutral-200 p-4 rounded-2xl font-black">
                سكّر
              </button>
            </div>
          </div>
        </div>
      )}

      {printOrder && (
        <div className="print-label" dir="rtl" style={{ background: "white", color: "black" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "2px solid black", paddingBottom: "8px" }}>
            <div>
              <div style={{ fontWeight: 900, fontSize: "22px" }}>MD Express</div>
              <div style={{ fontWeight: 900, fontSize: "20px" }}>{printOrder["Area"]}</div>
            </div>
            <img src="/logo.png" alt="MD Marketplace" style={{ width: "60px", height: "auto" }} />
          </div>

          <div style={{ marginTop: "10px", fontSize: "17px", lineHeight: 1.7 }}>
            <div><b>المتجر:</b> {printOrder["Trader Name"]}</div>
            <div><b>الزبون:</b> {printOrder["Customer Name"]}</div>
            <div><b>التلفون:</b> <span dir="ltr">{printOrder["Customer Phone"]}</span></div>
            <div><b>العنوان:</b> {printOrder["Customer Address"]}</div>
            <div><b>الكمية:</b> {printOrder["Quantity"]}</div>
            <div><b>المبلغ:</b> {amountText(printOrder)}</div>
            {printOrder["Note"] && <div><b>ملاحظة:</b> {printOrder["Note"]}</div>}
            <div><b>للمراجعة:</b> <span dir="ltr">81169919</span></div>
          </div>

          <div style={{ textAlign: "center", marginTop: "14px" }}>
            <canvas ref={barcodeRef}></canvas>
          </div>

          <div style={{ textAlign: "center", marginTop: "30px" }}>
            <QRCodeCanvas
              value={"https://www.md-marketplace.store/track/" + printOrder["Shipment Number"]}
              size={110}
            />
            <div style={{ fontWeight: 900, marginTop: "6px" }}>تتبّع شحنتك</div>
          </div>
        </div>
      )}
    </div>
  )
}
