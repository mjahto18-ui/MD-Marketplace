"use client"

import { useEffect, useRef, useState } from "react"

export default function DriverExpressPullPage() {
  const [me, setMe] = useState(null)
  const [stand, setStand] = useState(null)
  const [orders, setOrders] = useState([])
  const [pulled, setPulled] = useState([])
  const [scan, setScan] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [cameraOn, setCameraOn] = useState(false)
  const scanRef = useRef(null)
  const scannerRef = useRef(null)
  const busyRef = useRef(false)
  const standRef = useRef(null)
  const audioRef = useRef(null)
  const lastCodeRef = useRef({ code: "", time: 0 })

  useEffect(function () {
    fetch("/api/admin/me")
      .then(function (r) { return r.json() })
      .then(setMe)
    if (scanRef.current) scanRef.current.focus()
  }, [])

  useEffect(function () {
    if (message) beep(true)
  }, [message])

  useEffect(function () {
    if (error) beep(false)
  }, [error])

  function focusScan() {
    setTimeout(function () {
      if (scanRef.current) scanRef.current.focus()
    }, 100)
  }

  function ensureAudio() {
    try {
      if (!audioRef.current) {
        audioRef.current = new (window.AudioContext || window.webkitAudioContext)()
      }
      if (audioRef.current.state === "suspended") {
        audioRef.current.resume()
      }
    } catch (e) {}
  }

  function beep(ok) {
    ensureAudio()
    const ctx = audioRef.current
    if (!ctx) return
    try {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.frequency.value = ok ? 1200 : 300
      gain.gain.value = 0.2
      osc.start()
      osc.stop(ctx.currentTime + (ok ? 0.15 : 0.35))
    } catch (e) {}
    if (!ok && navigator.vibrate) navigator.vibrate([100, 50, 100])
  }

  function cleanCode(raw) {
    const text = String(raw || "").trim().toUpperCase()
    const loc = text.match(/LOC-\d+/)
    if (loc) return loc[0]
    const md = text.match(/MD-\d+/)
    if (md) return md[0]
    return text
  }

  async function openStand(code) {
    const res = await fetch("/api/driver/express/pull?stand=" + code)
    const data = await res.json()

    if (!res.ok) {
      setError(data.error || "صار في غلط")
      return
    }

    standRef.current = data.stand
    setStand(data.stand)
    setOrders(data.orders)
    setMessage("ستاند " + data.stand["Name"] + " - عليه " + data.orders.length + " طرد")
  }

  async function pullParcel(code) {
    const currentStand = standRef.current
    if (!currentStand) {
      setError("قوّص الستاند أول شي")
      return
    }

    const res = await fetch("/api/driver/express/pull", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        "Shipment Number": code,
        "Stand Code": "LOC-" + currentStand["Stand Number"]
      })
    })
    const data = await res.json()

    if (!res.ok) {
      setError(data.error || "صار في غلط")
      return
    }

    setOrders(function (old) {
      return old.filter(function (order) {
        return order["Shipment Number"] !== code
      })
    })
    setPulled(function (old) {
      return [data.order, ...old]
    })
    setMessage("انسحب: " + data.order["Customer Name"] + " - " + data.order["Area"])
  }

  async function handleCode(raw) {
    if (busyRef.current) return
    const code = cleanCode(raw)
    if (!code) return

    const now = Date.now()
    if (lastCodeRef.current.code === code && now - lastCodeRef.current.time < 3000) {
      return
    }
    lastCodeRef.current = { code: code, time: now }

    busyRef.current = true
    setMessage("")
    setError("")

    try {
      if (code.startsWith("LOC-")) {
        await openStand(code)
      } else {
        await pullParcel(code)
      }
    } catch (e) {
      setError("صار في غلط - جرّب مرة تانية")
    }

    setTimeout(function () {
      busyRef.current = false
    }, 800)
    focusScan()
  }

  async function toggleCamera() {
    ensureAudio()

    if (cameraOn) {
      if (scannerRef.current) {
        await scannerRef.current.stop().catch(function () {})
        scannerRef.current = null
      }
      setCameraOn(false)
      return
    }

    setError("")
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
        const scanner = new window.Html5Qrcode("express-scanner")
        scannerRef.current = scanner
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          function (decodedText) {
            handleCode(decodedText)
          },
          function () {}
        )
      } catch (e) {
        setError("ما فتحت الكاميرا - اعطي اذن للكاميرا")
        setCameraOn(false)
      }
    }, 300)
  }

  function money(order) {
    const amount = Number(order["COD Amount"] || 0)
    if (!amount) return "ما في مبلغ"
    return amount + " " + (order["COD Currency"] || "USD")
  }

  if (!me) {
    return (
      <div dir="rtl" className="min-h-screen bg-black text-white p-4 text-center font-black">
        تحميل...
      </div>
    )
  }

  if (!me.logged) {
    return (
      <div dir="rtl" className="min-h-screen bg-black text-white p-4 text-center">
        <div className="font-black text-xl mb-4">مش فايت</div>
        <a href="/admin/login" className="bg-amber-400 text-black font-black px-6 py-3 rounded-2xl">
          فوت من هون
        </a>
      </div>
    )
  }

  return (
    <div dir="rtl" className="min-h-screen bg-neutral-100 p-4">
      <style>{`
        input, select { background: white; color: black; }
      `}</style>

      <div className="max-w-2xl mx-auto">
                <a
          href="/driver-owner"
          className="block bg-white text-black rounded-2xl shadow p-3 mb-4 text-center font-black"
        >
          → رجوع لصفحة السائق
        </a>

        <div className="bg-black text-white rounded-3xl shadow-lg p-5 flex items-center justify-between mb-4">
          <div>
            <div className="font-black text-xl">MD Express</div>
            <div className="text-sm text-neutral-300">سحب السائق - {me.name}</div>
          </div>
          <img src="/logo.png" alt="MD Marketplace" style={{ width: "52px", height: "auto" }} />
        </div>

        <div className="bg-amber-400 text-black rounded-3xl shadow-lg p-4 mb-4 text-center">
          <div className="text-sm font-bold">انسحب بهالجلسة</div>
          <div className="font-black text-4xl">{pulled.length}</div>
        </div>

        <div className="bg-white text-black rounded-3xl shadow-lg p-5 mb-4 space-y-3">
          {stand ? (
            <div className="bg-amber-100 text-amber-900 rounded-2xl p-4 text-center">
              <div className="text-sm font-bold">عم تسحب من ستاند</div>
              <div className="font-black text-3xl">{stand["Name"]}</div>
              <div className="font-bold" dir="ltr">LOC-{stand["Stand Number"]}</div>
              <div className="font-bold">باقي عالستاند: {orders.length}</div>
            </div>
          ) : (
            <div className="bg-neutral-100 rounded-2xl p-4 text-center font-black text-lg">
              قوّص الستاند أول شي
            </div>
          )}

          <button
            onClick={toggleCamera}
            className="w-full bg-black text-white p-4 rounded-2xl font-black text-lg"
          >
            {cameraOn ? "سكّر الكاميرا" : "📷 افتح الكاميرا"}
          </button>

          {cameraOn && (
            <div id="express-scanner" className="w-full rounded-2xl overflow-hidden"></div>
          )}

          <input
            ref={scanRef}
            className="w-full border-4 border-black p-4 rounded-2xl text-center font-black text-xl"
            placeholder="أو اكتب / قوّص هون"
            value={scan}
            onChange={(e) => setScan(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                ensureAudio()
                handleCode(scan)
                setScan("")
              }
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
                standRef.current = null
                setStand(null)
                setOrders([])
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

        {stand && (
          <div className="bg-white text-black rounded-3xl shadow-lg p-5 mb-4">
            <div className="font-black text-lg mb-3">عالستاند ({orders.length})</div>
            <div className="space-y-2">
              {orders.map(function (order) {
                return (
                  <div key={order["Shipment Number"]} className="border-b pb-2">
                    <div className="flex justify-between">
                      <span className="font-bold" dir="ltr">{order["Shipment Number"]}</span>
                      <span className="font-black">{money(order)}</span>
                    </div>
                    <div className="text-sm text-neutral-600">
                      {order["Customer Name"]} - {order["Area"]} - كمية {order["Quantity"]}
                    </div>
                  </div>
                )
              })}
              {orders.length === 0 && (
                <div className="text-neutral-500 font-bold">ما بقى في طرود عهالستاند</div>
              )}
            </div>
          </div>
        )}

        <div className="bg-white text-black rounded-3xl shadow-lg p-5">
          <div className="font-black text-lg mb-3">انسحب معي ({pulled.length})</div>
          <div className="space-y-2">
            {pulled.map(function (order, index) {
              return (
                <div key={index} className="flex justify-between border-b pb-2">
                  <span className="font-bold" dir="ltr">{order["Shipment Number"]}</span>
                  <span>{order["Customer Name"]} - {order["Area"]}</span>
                </div>
              )
            })}
            {pulled.length === 0 && <div className="text-neutral-500">بعد ما انسحب شي</div>}
          </div>
        </div>
      </div>
    </div>
  )
}
