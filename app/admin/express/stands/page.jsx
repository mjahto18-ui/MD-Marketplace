"use client"

import { useEffect, useRef, useState } from "react"
import JsBarcode from "jsbarcode"

export default function ExpressStandsPage() {
  const [stands, setStands] = useState([])
  const [name, setName] = useState("")
  const [loading, setLoading] = useState(false)
  const [printStand, setPrintStand] = useState(null)
  const barcodeRef = useRef(null)

  async function loadStands() {
    const res = await fetch("/api/admin/express/stands")
    const data = await res.json()
    if (data.stands) setStands(data.stands)
    if (data.error) alert(data.error)
  }

  useEffect(() => {
    loadStands()
  }, [])

  useEffect(() => {
    if (printStand && barcodeRef.current) {
      JsBarcode(barcodeRef.current, "LOC-" + printStand["Stand Number"], {
        format: "CODE128",
        width: 3,
        height: 90,
        displayValue: true,
        fontSize: 20,
        margin: 5
      })
    }
  }, [printStand])

  async function addStand() {
    if (!name) {
      alert("حط اسم الستاند")
      return
    }

    setLoading(true)

    const res = await fetch("/api/admin/express/stands", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ "Name": name })
    })

    const data = await res.json()
    setLoading(false)

    if (!res.ok) {
      alert(data.error || "صار في غلط")
      return
    }

    setName("")
    loadStands()
  }

  async function toggleStatus(stand) {
    const newStatus = stand["Status"] === "Active" ? "Inactive" : "Active"

    const res = await fetch("/api/admin/express/stands", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        "Stand ID": stand["Stand ID"],
        "Status": newStatus
      })
    })

    if (!res.ok) {
      const data = await res.json()
      alert(data.error || "صار في غلط")
      return
    }

    loadStands()
  }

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
        <button
    onClick={() => window.location.href = "/admin/express"}
    className="bg-black border border-yellow-500/30 text-yellow-400 px-4 py-2 rounded-full font-black text-sm mb-4"
  >
    ← رجوع ل Express
  </button>
        <div className="bg-black text-white rounded-3xl shadow-lg p-5 flex items-center justify-between mb-4">
          <div>
            <div className="font-black text-xl">MD Express</div>
            <div className="text-sm text-neutral-300">ستاندات المستودع</div>
          </div>
          <img src="/logo.png" alt="MD Marketplace" style={{ width: "52px", height: "auto" }} />
        </div>

        <div className="bg-white text-black rounded-3xl shadow-lg p-4 mb-4 space-y-3">
          <label className="block font-bold">
            اسم الستاند
            <input
              className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1"
              placeholder="مثلا المنية"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <button
            disabled={loading}
            onClick={addStand}
            className="w-full bg-amber-500 text-black p-4 rounded-2xl font-black text-lg"
          >
            {loading ? "عم نزيد..." : "زيد ستاند"}
          </button>
        </div>

        <div className="space-y-3">
          {stands.map(function (stand) {
            return (
              <div key={stand["Stand ID"]} className="bg-white text-black rounded-3xl shadow-lg p-5">
                <div className="flex justify-between items-center">
                  <div className="font-black text-lg">{stand["Name"]}</div>
                  <div className={stand["Status"] === "Active"
                    ? "bg-green-100 text-green-700 px-3 py-1 rounded-full font-black text-sm"
                    : "bg-red-100 text-red-700 px-3 py-1 rounded-full font-black text-sm"}>
                    {stand["Status"] === "Active" ? "شغّال" : "موقّف"}
                  </div>
                </div>

                <div className="flex justify-between py-2 mt-2">
                  <span className="text-neutral-500">الكود</span>
                  <span className="font-black" dir="ltr">LOC-{stand["Stand Number"]}</span>
                </div>

                <button
                  onClick={() => setPrintStand(stand)}
                  className="w-full bg-black text-white p-3 rounded-2xl font-black mt-3"
                >
                  اطبع ليبل الستاند
                </button>

                <button
                  onClick={() => toggleStatus(stand)}
                  className="w-full border-2 border-neutral-200 p-3 rounded-2xl font-black mt-2"
                >
                  {stand["Status"] === "Active" ? "وقّف الستاند" : "فعّل الستاند"}
                </button>
              </div>
            )
          })}

          {stands.length === 0 && (
            <div className="bg-white text-black rounded-3xl shadow-lg p-5 text-center font-bold">
              ما في ستاندات بعد
            </div>
          )}
        </div>
      </div>

      {printStand && (
        <div id="label-print" className="bg-white text-black border mt-6 p-4 text-center max-w-2xl mx-auto">
          <div className="flex items-center justify-between">
            <img
              src="/logo.png"
              alt="MD Marketplace"
              style={{ width: "55px", height: "auto" }}
            />
            <div className="text-left">
              <div className="font-black text-xl">MD Express</div>
              <div className="font-black">ستاند</div>
            </div>
          </div>

          <div className="font-black mt-8" style={{ fontSize: "48px", lineHeight: 1.2 }}>
            {printStand["Name"]}
          </div>

          <canvas ref={barcodeRef} className="mx-auto mt-8"></canvas>

          <button
            onClick={() => window.print()}
            className="w-full bg-green-600 text-white p-3 rounded font-black mt-8"
          >
            اطبع
          </button>

          <button
            onClick={() => setPrintStand(null)}
            className="w-full bg-black text-white p-3 rounded font-black mt-2"
          >
            سكّر
          </button>
        </div>
      )}
    </div>
  )
}
