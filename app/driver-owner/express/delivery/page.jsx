"use client"

import { useEffect, useRef, useState } from "react"

export default function DriverExpressDeliveryPage() {
  const [me, setMe] = useState(null)
  const [orders, setOrders] = useState([])
  const [selected, setSelected] = useState(null)
  const [scanned, setScanned] = useState(false)
  const [scan, setScan] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [cameraOn, setCameraOn] = useState(false)
  const [showReasons, setShowReasons] = useState(false)
  const [note, setNote] = useState("")
  const [todayOrders, setTodayOrders] = useState([])
  const [summary, setSummary] = useState(null)
  const scanRef = useRef(null)
  const scannerRef = useRef(null)
  const audioRef = useRef(null)

  useEffect(function () {
    fetch("/api/admin/me")
      .then(function (r) { return r.json() })
      .then(setMe)
    loadOrders()
    if (scanRef.current) scanRef.current.focus()
  }, [])

  useEffect(function () {
    if (message) beep(true)
  }, [message])

  useEffect(function () {
    if (error) beep(false)
  }, [error])

  async function loadOrders() {
    const res = await fetch("/api/driver/express/delivery")
    const data = await res.json()
        if (res.ok) {
      setOrders(data.orders)
      setTodayOrders(data.todayOrders || [])
      setSummary(data.summary || null)
    }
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
    const md = text.match(/MD-\d+/)
    if (md) return md[0]
    return text
  }

  function handleCode(raw) {
    const code = cleanCode(raw)
    if (!code) return
    setMessage("")
    setError("")
    setShowReasons(false)
    setNote("")

    const order = orders.find(function (o) {
      return o["Shipment Number"] === code
    })

    if (!order) {
      setSelected(null)
      setError("هالطرد مش معك: " + code)
      return
    }

    setSelected(order)
    setScanned(true)
    beep(true)
  }

  async function confirmAction(action, reason) {
    if (!selected) return
    setMessage("")
    setError("")

    const res = await fetch("/api/driver/express/delivery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        "Shipment Number": selected["Shipment Number"],
        "Action": action,
        "Reason": reason || "",
        "Note": note
      })
    })
    const data = await res.json()

    if (!res.ok) {
      setError(data.error || "صار في غلط")
      return
    }

    if (action === "delivered") {
      setMessage("تسلّم: " + selected["Customer Name"] + " - قبضت " + money(selected))
      
     } else if (action === "return_stand") {
      setMessage("طلبت إرجاع عالستاند، ناطر تأكيد المستودع: " + selected["Customer Name"])
    } else if (action === "returned") {
      setMessage("مرتجع للتاجر: " + selected["Customer Name"] + " - " + reason)
    } else {
      setMessage("ما تسلّم ورجع عالمستودع: " + selected["Customer Name"] + " - " + reason)
    }

        loadOrders()
    
    setSelected(null)
    setScanned(false)
     setNote("")
    setShowReasons(false)
    if (scanRef.current) scanRef.current.focus()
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
        const scanner = new window.Html5Qrcode("delivery-scanner")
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

  function sumMoney(list) {
    const totals = {}
    list.forEach(function (order) {
      const amount = Number(order["COD Amount"] || 0)
      if (!amount) return
      const currency = order["COD Currency"] || "USD"
      totals[currency] = (totals[currency] || 0) + amount
    })
    const parts = Object.keys(totals).map(function (currency) {
      return totals[currency].toLocaleString() + " " + currency
    })
    return parts.length ? parts.join(" + ") : "0"
  }

  const unsettledOrders = todayOrders.filter(function (order) {
    return order["Movement Type"] === "تسليم زبون" && !order["Settled"]
  })
  
  function phoneIntl(phone) {
  const digits = String(phone || "").replace(/\D/g, "")
  if (digits.startsWith("961")) return digits
  if (digits.startsWith("0")) return "961" + digits.slice(1)
  return "961" + digits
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
            <div className="text-sm text-neutral-300">تسليم السائق - {me.name}</div>
          </div>
          <img src="/logo.png" alt="MD Marketplace" style={{ width: "52px", height: "auto" }} />
        </div>

                <div className="grid grid-cols-3 gap-3 mb-3">
          <div className="bg-white text-black rounded-3xl shadow-lg p-4 text-center">
            <div className="text-sm font-bold">مجموع اليوم</div>
            <div className="font-black text-4xl">
              {summary ? summary.pulledToday - summary.returnedStandToday : 0}
            </div>
          </div>
          <div className="bg-green-500 text-white rounded-3xl shadow-lg p-4 text-center">
            <div className="text-sm font-bold">تسلّم اليوم</div>
            <div className="font-black text-4xl">{summary ? summary.deliveredToday : 0}</div>
          </div>
          <div className="bg-amber-400 text-black rounded-3xl shadow-lg p-4 text-center">
            <div className="text-sm font-bold">الباقي معي</div>
            <div className="font-black text-4xl">{orders.length}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-black text-amber-400 rounded-3xl shadow-lg p-4 text-center">
            <div className="text-sm font-bold">قبضت وما تحاسبت</div>
            <div className="font-black text-2xl">{sumMoney(unsettledOrders)}</div>
          </div>
          <div className="bg-white text-black rounded-3xl shadow-lg p-4 text-center">
            <div className="text-sm font-bold">باقي يقبض</div>
               <div className="font-black text-2xl">
              {sumMoney(orders.filter(function (o) { return !o["Return Pending"] }))}
            </div>
          </div>
        </div>

        <div className="bg-white text-black rounded-3xl shadow-lg p-5 mb-4 space-y-3">
          <button
            onClick={toggleCamera}
            className="w-full bg-black text-white p-4 rounded-2xl font-black text-lg"
          >
            {cameraOn ? "سكّر الكاميرا" : "📷 افتح الكاميرا"}
          </button>

          {cameraOn && (
            <div id="delivery-scanner" className="w-full rounded-2xl overflow-hidden"></div>
          )}

          <input
            ref={scanRef}
            className="w-full border-4 border-black p-4 rounded-2xl text-center font-black text-xl"
            placeholder="قوّص الطرد عند الزبون"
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

           {selected && (
            <div className="relative bg-amber-100 text-amber-900 rounded-2xl p-4 space-y-2">
              <button
                onClick={() => {
                  setSelected(null)
                  setScanned(false)
                  setShowReasons(false)
                  setNote("")
                }}
                className="absolute top-2 left-2 bg-black text-white w-8 h-8 rounded-full font-black"
              >
                ✕
              </button>
              <div className="text-center">
                <div className="font-black text-2xl">{selected["Customer Name"]}</div>
                <div className="font-bold" dir="ltr">{selected["Shipment Number"]}</div>
                <div className="font-bold">{selected["Area"]}</div>
                <div className="font-bold" dir="ltr">{selected["Customer Phone"]}</div>
                {(selected["Address"] || selected["Customer Address"]) && (
                  <div className="font-bold">{selected["Address"] || selected["Customer Address"]}</div>
                )}
              </div>

               <div className="grid grid-cols-2 gap-3">
                <a
                  href={"tel:" + selected["Customer Phone"]}
                  className="bg-black text-white p-3 rounded-2xl font-black text-center"
                >
                  📞 اتصال
                </a>
                <a
                  href={"https://wa.me/" + phoneIntl(selected["Customer Phone"])}
                  target="_blank"
                  className="bg-green-600 text-white p-3 rounded-2xl font-black text-center"
                >
                  واتساب
                </a>
              </div>

              <div className="bg-black text-amber-400 rounded-2xl p-4 text-center">
                <div className="text-sm font-bold">المبلغ اللي بدك تقبضو</div>
                <div className="font-black text-3xl">{money(selected)}</div>
              </div>
                            {selected["Return Pending"] ? (
                <div className="bg-red-100 text-red-700 rounded-2xl p-3 text-center font-black">
                  ناطر تأكيد الستاند بالمستودع
                </div>
              ) : !scanned ? (

                 
                <div className="space-y-2">
                  <div className="bg-white border-2 border-dashed border-neutral-300 rounded-2xl p-3 text-center font-black text-neutral-500">
                    قوّص الطرد عند الزبون حتى تسلّم
                  </div>
                  <button
                    onClick={() => {
                      if (window.confirm("تطلب إرجاع هالطرد عالستاند؟ بيضل بحسابك حتى يقوّصوه بالمستودع")) {
                        confirmAction("return_stand", "")
                      }
                    }}
                    className="w-full bg-white border-2 border-neutral-300 text-neutral-700 p-3 rounded-2xl font-black"
                  >
                    إرجاع عالستاند
                  </button>
                </div>
              ) : !showReasons ? (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => confirmAction("delivered", "")}
                    className="bg-green-600 text-white p-4 rounded-2xl font-black text-lg"
                  >
                    تسلّم وقبضت
                  </button>
                  <button
                    onClick={() => setShowReasons(true)}
                    className="bg-red-600 text-white p-4 rounded-2xl font-black text-lg"
                  >
                    ما تسلّم
                  </button>
                </div>
              ) : (

            
                <div className="space-y-2">
                    <input
                    className="w-full border-2 border-neutral-200 p-3 rounded-2xl"
                    placeholder="نوت (اختياري)"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                
                  <div className="font-black text-center">ليش ما تسلّم؟</div>
                  {["ما رد عالتلفون", "رفض يستلم", "عنوان غلط", "طلب تأجيل"].map(function (reason) {
                    return (
                      <button
                        key={reason}
                        onClick={() => confirmAction(reason === "رفض يستلم" ? "returned" : "failed", reason)}
                        className="w-full bg-white border-2 border-red-200 text-red-700 p-3 rounded-2xl font-black"
                      >
                        {reason}
                      </button>
                    )
                  })}
                  <button
                    onClick={() => setShowReasons(false)}
                    className="w-full border-2 border-neutral-200 p-3 rounded-2xl font-black"
                  >
                    رجوع
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="bg-white text-black rounded-3xl shadow-lg p-5">
          <div className="font-black text-lg mb-3">الطرود اللي معي ({orders.length})</div>
          <div className="space-y-2">
                        {orders.map(function (order) {
              return (
                <div
                  key={order["Shipment Number"]}
                  className="border-b pb-3 space-y-2"
                >
                  
                   <button
                    onClick={() => {
                      setSelected(order)
                      setScanned(false)
                      setShowReasons(false)
                      setNote("")
                    }}
                    className="w-full text-right"
                  >
                
                    <div className="flex justify-between">
                      <span className="font-bold" dir="ltr">{order["Shipment Number"]}</span>
                      <span className="font-black">{money(order)}</span>
                    </div>
                    <div className="text-sm text-neutral-600">
                      {order["Customer Name"]} - {order["Area"]} - كمية {order["Quantity"]}
                    </div>
                    {(order["Address"] || order["Customer Address"]) && (
                      <div className="text-sm font-bold">
                        {order["Address"] || order["Customer Address"]}
                      </div>
                    )}
                      {order["Return Pending"] && (
                      <div className="text-sm font-black text-red-600">ناطر تأكيد الستاند</div>
                    )}
                 </button>


                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={"tel:" + order["Customer Phone"]}
                      className="bg-black text-white p-2 rounded-xl font-black text-center text-sm"
                    >
                      📞 {order["Customer Phone"]}
                    </a>
                    <a
                      href={"https://wa.me/" + phoneIntl(order["Customer Phone"])}
                      target="_blank"
                      className="bg-green-600 text-white p-2 rounded-xl font-black text-center text-sm"
                    >
                      واتساب
                    </a>
                  </div>
                </div>
              )
            })}
            {orders.length === 0 && (
              <div className="text-neutral-500 font-bold">ما معك طرود هلق</div>
            )}
          </div>
        </div>
                <div className="bg-white text-black rounded-3xl shadow-lg p-5 mt-4">
          <div className="font-black text-lg mb-3">شو صار اليوم ({todayOrders.length})</div>
          <div className="space-y-2">
            {todayOrders.map(function (order) {
              const delivered = order["Movement Type"] === "تسليم زبون"
              const returned = order["Movement Type"] === "مرتجع"
              return (
                <div key={order["Shipment Number"]} className="border-b pb-2">
                  <div className="flex justify-between">
                    <span className="font-bold" dir="ltr">{order["Shipment Number"]}</span>
                    <span className={delivered ? "font-black text-green-600" : returned ? "font-black text-red-600" : "font-black text-amber-600"}>
                     {delivered ? (order["Settled"] ? "تسلّم - تحاسب" : "تسلّم - ما تحاسب") : returned ? "مرتجع" : "ما تسلّم"}
                    </span>
                  </div>
                  <div className="text-sm text-neutral-600">
                    {order["Customer Name"]} - {order["Area"]}
                    {delivered && " - قبضت " + money(order)}
                  </div>
                  {order["Note"] && (
                    <div className="text-sm font-bold">{order["Note"]}</div>
                  )}
                  <div className="text-xs text-neutral-400">
                    {new Date(order["Created Date"]).toLocaleTimeString("ar-LB", { timeZone: "Asia/Beirut", hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
              )
            })}
            {todayOrders.length === 0 && (
              <div className="text-neutral-500 font-bold">بعد ما صار شي اليوم</div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
