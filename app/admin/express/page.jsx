"use client"

import { useEffect, useRef, useState } from "react"
import JsBarcode from "jsbarcode"
import { QRCodeCanvas } from "qrcode.react"
import { Wine } from "lucide-react"

export default function ExpressMainPage() {
  const [orders, setOrders] = useState([])
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("الكل")
  const [printOrder, setPrintOrder] = useState(null)
  const barcodeRef = useRef(null)
  const [showInfo, setShowInfo] = useState(false)
  const [infoScan, setInfoScan] = useState("")
  const [cameraOn, setCameraOn] = useState(false)
  const scannerRef = useRef(null)
  const infoRef = useRef(null)

    function goBack() {
    if (window.history.length > 1) {
      window.history.back()
    } else {
      window.location.href = "/admin/dashboard"
    }
  }

  async function loadOrders() {
    const res = await fetch("/api/admin/express/orders")
    const data = await res.json()
    if (data.orders) setOrders(data.orders)
    if (data.error) alert(data.error)
  }

    function openParcel(raw) {
    const match = String(raw || "").toUpperCase().match(/MD-\d+/)
    if (!match) {
      alert("هيدا مش رقم طرد: " + raw)
      return
    }
    window.location.href = "/track/" + match[0]
  }

  async function toggleCamera() {
    if (cameraOn) {
      if (scannerRef.current) {
        await scannerRef.current.stop().catch(function () {})
        scannerRef.current = null
      }
      setCameraOn(false)
      return
    }

    if (!window.Html5Qrcode) {
      await new Promise(function (resolve, reject) {
        const s = document.createElement("script")
        s.src = "https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js"
        s.onload = resolve
        s.onerror = reject
        document.head.appendChild(s)
      })
    }

    setCameraOn(true)
    setTimeout(async function () {
      try {
        const scanner = new window.Html5Qrcode("info-scanner")
        scannerRef.current = scanner
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          function (decodedText) {
            openParcel(decodedText)
          },
          function () {}
        )
      } catch (e) {
        alert("ما فتحت الكاميرا - اعطي اذن للكاميرا")
        setCameraOn(false)
      }
    }, 300)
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
        fontSize: 16,
        margin: 5
      })
    }
  }, [printOrder])

  function statusArabic(status) {
    if (status === "In Warehouse") return "بالمستودع"
    if (status === "Sorting") return "عم ينفرز"
    if (status === "With Driver") return "مع السائق"
    if (status === "Return Pending") return "ناطر تأكيد ستاند"
    if (status === "Delivered") return "تسلّم"
    if (status === "Returned") return "رجع"
    if (status === "Received") return "استلمناه"
    if (status === "Rejected") return "مرفوض"
    return status
  }

  function countByStatus(status) {
    if (status === "الكل") return orders.length
    return orders.filter(function (order) {
      return order["Inventory Status"] === status
    }).length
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
          html, body {
            height: 150mm;
            overflow: hidden;
            margin: 0;
            padding: 0;
          }

          .print-hide {
            display: none !important;
          }

          body * {
            visibility: hidden;
          }

          #label-print button {
            display: none;
          }

          #label-print, #label-print * {
            visibility: visible;
          }

          #label-print {
            position: absolute;
            top: -3mm;
            left: 4mm;
            width: 93mm;
            height: 148mm;
            padding: 3mm;
            box-sizing: border-box;
          }

          @page {
            size: 100mm 150mm;
            margin: 0;
          }
        }
      `}</style>

      <div className="max-w-2xl mx-auto print-hide">
        <button onClick={goBack} className="mb-3 bg-black text-yellow-400 border border-yellow-500/40 px-4 py-2 rounded-2xl font-black">
          رجوع
        </button>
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
          <a href="/admin/express/sorting" className="bg-black text-yellow-400 border border-yellow-500/40 p-4 rounded-2xl font-black text-lg text-center">
            فرز
          </a>
          <a href="/admin/express/stands" className="bg-black text-yellow-400 border border-yellow-500/40 p-4 rounded-2xl font-black text-lg text-center">
            الستاندات
          </a>
          <a href="/admin/express/traders" className="bg-black text-white p-4 rounded-2xl font-black text-lg text-center">
            المتاجر
          </a>
          <a href="/admin/express/driver-report" className="col-span-2 bg-black text-yellow-400 border border-yellow-500/40 p-4 rounded-2xl font-black text-lg text-center">
            ريبورت الدرايفرات
          </a>
            <button
            onClick={() => {
              setShowInfo(!showInfo)
              setTimeout(function () {
                if (infoRef.current) infoRef.current.focus()
              }, 100)
            }}
            className="col-span-2 bg-black text-yellow-400 border border-yellow-500/40 p-4 rounded-2xl font-black text-lg text-center"
          >
            🔍 استعلام عن طرد
          </button>
        </div>
         {showInfo && (
  <div className="bg-white text-black rounded-3xl shadow-lg p-4 mb-4 space-y-3">
    <input
      ref={infoRef}
      className="w-full border-4 border-black p-4 rounded-2xl text-center font-black text-xl"
      placeholder="قوّص الطرد هون"
      value={infoScan}
      onChange={(e) => setInfoScan(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") openParcel(infoScan)
      }}
    />
    <button
      onClick={toggleCamera}
      className="w-full bg-black text-white p-3 rounded-2xl font-black"
    >
      {cameraOn ? "سكّر الكاميرا" : "📷 افتح الكاميرا"}
    </button>
    {cameraOn && (
      <div id="info-scanner" className="w-full rounded-2xl overflow-hidden"></div>
    )}
  </div>
)}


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
            <option value="الكل">الكل ({countByStatus("الكل")})</option>
            <option value="In Warehouse">بالمستودع ({countByStatus("In Warehouse")})</option>
            <option value="Sorting">عم ينفرز ({countByStatus("Sorting")})</option>
            <option value="With Driver">مع السائق ({countByStatus("With Driver")})</option>
            <option value="Return Pending">ناطر تأكيد ستاند ({countByStatus("Return Pending")})</option>
            <option value="Delivered">تسلّم ({countByStatus("Delivered")})</option>
            <option value="Returned">رجع ({countByStatus("Returned")})</option>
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
        <div id="label-print" className="bg-white text-black border mt-6 p-4 text-center max-w-2xl mx-auto">
          <div className="flex items-center justify-between">
            <img
              src="/logo.png"
              alt="MD Marketplace"
              style={{ width: "55px", height: "auto" }}
            />
            <div className="text-left">
              <div className="font-black text-xl">MD Express</div>
              <div className="font-black">{printOrder["Area"]}</div>
            </div>
          </div>
          <canvas ref={barcodeRef} className="mx-auto mt-2"></canvas>
          <div className="text-xs">للمراجعة يرجى التواصل على الرقم 81169919</div>

          <div className="text-right mt-3 space-y-1">
            <p>من: {printOrder["Trader Name"]}</p>
            <p>إلى: {printOrder["Customer Name"]}</p>
            <p>{printOrder["Area"]} - {printOrder["Customer Address"]}</p>
            <p dir="ltr">{printOrder["Customer Phone"]}</p>
            <p>البضاعة: {printOrder["Items Description"]} - {printOrder["Quantity"]} قطعة</p>
            {printOrder["Fragile"] === "Yes" && (
              <p className="font-black text-xl flex items-center gap-2">
                <Wine size={32} strokeWidth={2.5} />
                قابل للكسر
              </p>
            )}
            {printOrder["Note"] && <p className="text-sm">ملاحظة: {printOrder["Note"]}</p>}
            <p className="font-black">
              المبلغ المطلوب: {printOrder["COD Currency"] === "USD"
                ? Number(printOrder["COD Amount"] || 0).toFixed(2)
                : (Number(printOrder["COD Amount"] || 0) / 90000).toFixed(2)}$ / {printOrder["COD Currency"] === "USD"
                ? (Number(printOrder["COD Amount"] || 0) * 90000).toLocaleString()
                : Number(printOrder["COD Amount"] || 0).toLocaleString()} ل.ل
            </p>
          </div>

          <div className="mt-4 flex justify-center">
            <QRCodeCanvas
              value={"https://www.md-marketplace.store/track/" + printOrder["Shipment Number"]}
              size={90}
            />
          </div>
          <div className="text-xs">تفاصيل الطرد</div>

          <button
            onClick={() => window.print()}
            className="w-full bg-green-600 text-white p-3 rounded font-black mt-4"
          >
            اطبع
          </button>

          <button
            onClick={() => setPrintOrder(null)}
            className="w-full bg-black text-white p-3 rounded font-black mt-2"
          >
            سكّر
          </button>
        </div>
      )}
    </div>
  )
}
