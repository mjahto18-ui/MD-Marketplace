"use client"

import { useEffect, useRef, useState } from "react"

export default function ExpressSortingPage() {
  const [stands, setStands] = useState([])
  const [stand, setStand] = useState(null)
  const [scan, setScan] = useState("")
  const [doneBy, setDoneBy] = useState("")
  const [sorted, setSorted] = useState([])
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const scanRef = useRef(null)

  async function loadStands() {
    const res = await fetch("/api/admin/express/stands")
    const data = await res.json()
    if (data.stands) setStands(data.stands)
  }

    useEffect(() => {
    loadStands()
    if (scanRef.current) scanRef.current.focus()

    async function loadMe() {
      const res = await fetch("/api/admin/me")
      const data = await res.json()
      const user = data?.user || data
      if (user?.name) setDoneBy(user.name)
    }
    loadMe()
  }, [])

  function focusScan() {
    setTimeout(function () {
      if (scanRef.current) scanRef.current.focus()
    }, 100)
  }

  async function handleScan() {
    const code = scan.trim()
    setScan("")
    setMessage("")
    setError("")

    if (!code) return

    if (code.startsWith("LOC-")) {
      const number = Number(code.replace("LOC-", ""))
      const found = stands.find(function (item) {
        return item["Stand Number"] === number
      })

      if (!found) {
        setError("هالستاند مش موجود: " + code)
        focusScan()
        return
      }

      if (found["Status"] !== "Active") {
        setError("هالستاند موقّف: " + found["Name"])
        focusScan()
        return
      }

      setStand(found)
      setMessage("عم تفرز عستاند " + found["Name"])
      focusScan()
      return
    }

    if (!stand) {
      setError("قوّص الستاند أول شي")
      focusScan()
      return
    }

    const res = await fetch("/api/admin/express/sorting", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        "Shipment Number": code,
        "Stand Code": "LOC-" + stand["Stand Number"],
        "Stand Name": stand["Name"],
        "Done By": doneBy
      })
    })

    const data = await res.json()

    if (!res.ok) {
      setError(data.error || "صار في غلط")
      focusScan()
      return
    }

    setSorted(function (old) {
      return [data.order, ...old]
    })
    setMessage(data.movementType + ": " + data.order["Customer Name"] + " - " + data.order["Area"])
    focusScan()
  }

  return (
    <div dir="rtl" className="min-h-screen bg-neutral-100 p-4">
      <style>{`
        input, select { background: white; color: black; }
      `}</style>

      <div className="max-w-2xl mx-auto">
        <button
    onClick={() => window.location.href = "/admin/express"}
    className="bg-black border border-yellow-500/30 text-yellow-400 px-4 py-2 rounded-full font-black text-sm mb-4"
  >
    ← رجوع ل Express
  </button>
        <div className="bg-black text-white rounded-3xl shadow-lg p-5 flex items-center justify-between mb-4">
          <div>
            <div className="font-black text-xl">MD Express</div>
            <div className="text-sm text-neutral-300">فرز عالستاندات</div>
          </div>
          <img src="/logo.png" alt="MD Marketplace" style={{ width: "52px", height: "auto" }} />
        </div>

        <div className="bg-white text-black rounded-3xl shadow-lg p-5 mb-4 space-y-3">
          <label className="block font-bold">
            اسمك
            <input
              className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1"
              placeholder="مين عم يفرز"
              value={doneBy}
              onChange={(e) => setDoneBy(e.target.value)}
            />
          </label>

          {stand ? (
            <div className="bg-amber-100 text-amber-900 rounded-2xl p-4 text-center">
              <div className="text-sm font-bold">عم تفرز عستاند</div>
              <div className="font-black text-3xl">{stand["Name"]}</div>
              <div className="font-bold" dir="ltr">LOC-{stand["Stand Number"]}</div>
            </div>
          ) : (
            <div className="bg-neutral-100 rounded-2xl p-4 text-center font-black text-lg">
              قوّص الستاند أول شي
            </div>
          )}

          <input
            ref={scanRef}
            className="w-full border-4 border-black p-4 rounded-2xl text-center font-black text-xl"
            placeholder="قوّص هون"
            value={scan}
            onChange={(e) => setScan(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleScan()
            }}
          />

          {message && (
            <div className="bg-green-100 text-green-800 rounded-2xl p-3 text-center font-black">
              {message}
            </div>
          )}

          {error && (
            <div className="bg-red-100 text-red-800 rounded-2xl p-3 text-center font-black">
              {error}
            </div>
          )}

          {stand && (
            <button
              onClick={() => {
                setStand(null)
                setMessage("")
                setError("")
                focusScan()
              }}
              className="w-full border-2 border-neutral-200 p-3 rounded-2xl font-black"
            >
              ستاند تاني
            </button>
          )}
        </div>

        <div className="bg-white text-black rounded-3xl shadow-lg p-5">
          <div className="font-black text-lg mb-3">انفرز بهالجلسة ({sorted.length})</div>
          <div className="space-y-2">
            {sorted.map(function (order, index) {
              return (
                <div key={index} className="flex justify-between border-b pb-2">
                  <span className="font-bold" dir="ltr">{order["Shipment Number"]}</span>
                  <span>{order["Customer Name"]} - {order["Area"]}</span>
                </div>
              )
            })}
            {sorted.length === 0 && <div className="text-neutral-500">بعد ما انفرز شي</div>}
          </div>
        </div>
      </div>
    </div>
  )
}
