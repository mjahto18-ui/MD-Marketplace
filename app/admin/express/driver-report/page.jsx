"use client"
export const dynamic = "force-dynamic"

import { useEffect, useState } from "react"
import Link from "next/link"

export default function DriverReportPage() {
  const [drivers, setDrivers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [openDriver, setOpenDriver] = useState("")
  const [settling, setSettling] = useState("")

  useEffect(function () {
    load()
  }, [])

  async function load() {
    setLoading(true)
    setError("")

    try {
      const res = await fetch("/api/admin/express/driver-report", {
        credentials: "include",
        cache: "no-store"
      })
      const data = await res.json()

      if (!res.ok) {
        setError(data.error || "صار في غلط")
        setLoading(false)
        return
      }

      setDrivers(data.drivers || [])
    } catch (err) {
      setError("ما قدرنا نجيب التقرير")
    }

    setLoading(false)
  }

  async function settle(movementId) {
    const ok = window.confirm("استلمت المصاري؟")
    if (!ok) return

    setSettling(movementId)

    try {
      const res = await fetch("/api/admin/express/driver-report", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ "Movement ID": movementId })
      })
      const data = await res.json()

      if (!res.ok) {
        alert(data.error || "صار في غلط")
        setSettling("")
        return
      }

      await load()
    } catch (err) {
      alert("ما قدرنا نحاسب")
    }

    setSettling("")
  }

  function totalByCurrency(list, currency) {
    return list
      .filter(function (item) {
        return item["COD Currency"] === currency
      })
      .reduce(function (sum, item) {
        return sum + Number(item["COD Amount"] || 0)
      }, 0)
  }

  function formatMoney(amount, currency) {
    return Number(amount || 0).toLocaleString("en-US") + " " + currency
  }

  return (
    <div className="min-h-screen bg-[#0F0F0F] text-white p-4">
      <div className="max-w-3xl mx-auto space-y-4">

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black">ريبورت الدرايفرات</h1>
            <p className="text-sm text-white/50 mt-1">MD Express - Driver Report</p>
          </div>
          <Link
            href="/admin/express"
            className="px-4 py-2 rounded-2xl bg-[#141414] border border-white/10 text-sm font-bold"
          >
            رجوع
          </Link>
        </div>

        <button
          onClick={load}
          className="w-full py-3 rounded-2xl bg-[#FFD700] text-black font-black"
        >
          تحديث
        </button>

        {loading && (
          <div className="text-center py-10 text-white/50">عم نجيب التقرير...</div>
        )}

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-300 rounded-3xl p-4">
            {error}
          </div>
        )}

        {!loading && !error && drivers.length === 0 && (
          <div className="text-center py-10 text-white/50">ما في درايفرات</div>
        )}

         {[...drivers].sort(function (a, b) {
          if (b.withDriver !== a.withDriver) return b.withDriver - a.withDriver
          if (b.unsettled.length !== a.unsettled.length) return b.unsettled.length - a.unsettled.length
          return b.deliveredToday - a.deliveredToday
        }).map(function (driver) {
          const isOpen = openDriver === driver["User ID"]
          const unsettledUSD = totalByCurrency(driver.unsettled, "USD")
          const unsettledLBP = totalByCurrency(driver.unsettled, "LBP")

          return (
            <div
              key={driver["User ID"]}
              className="bg-[#141414] border border-white/[0.06] rounded-3xl overflow-hidden"
            >
              <button
                onClick={function () {
                  if (isOpen) {
                    setOpenDriver("")
                  } else {
                    setOpenDriver(driver["User ID"])
                  }
                }}
                className="w-full text-right p-5"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-lg font-black">{driver.Name}</div>
                    <div className="text-sm text-white/50 mt-1">{driver.Mobile}</div>
                  </div>
                  <div className="text-2xl">{isOpen ? "−" : "+"}</div>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                  <div className="bg-[#0F0F0F] rounded-2xl p-3">
                    <div className="text-xl font-black">{driver.withDriver}</div>
                    <div className="text-[11px] text-white/50 mt-1">معو هلق</div>
                  </div>
                  <div className="bg-[#0F0F0F] rounded-2xl p-3">
                    <div className="text-xl font-black text-green-400">
                      {driver.deliveredToday}
                    </div>
                    <div className="text-[11px] text-white/50 mt-1">سلّم اليوم</div>
                  </div>
                  <div className="bg-[#0F0F0F] rounded-2xl p-3">
                    <div className="text-xl font-black text-[#FFD700]">
                      {driver.unsettled.length}
                    </div>
                    <div className="text-[11px] text-white/50 mt-1">قبض وما تحاسب</div>
                  </div>
                </div>

                {driver.unsettled.length > 0 && (
                  <div className="mt-3 text-sm font-bold text-[#FFD700]">
                    {unsettledUSD > 0 && (
                      <span>{formatMoney(unsettledUSD, "USD")} </span>
                    )}
                    {unsettledLBP > 0 && (
                      <span>{formatMoney(unsettledLBP, "LBP")}</span>
                    )}
                  </div>
                )}
              </button>

              {isOpen && (
                <div className="border-t border-white/[0.06] p-5 space-y-6">

                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="bg-[#0F0F0F] rounded-2xl p-3">
                      <div className="text-lg font-black">{driver.failedToday}</div>
                      <div className="text-[11px] text-white/50 mt-1">فشل اليوم</div>
                    </div>
                    <div className="bg-[#0F0F0F] rounded-2xl p-3">
                      <div className="text-lg font-black">{driver.returnedToday}</div>
                      <div className="text-[11px] text-white/50 mt-1">مرتجع اليوم</div>
                    </div>
                    <div className="bg-[#0F0F0F] rounded-2xl p-3">
                      <div className="text-lg font-black">{driver.returnPending}</div>
                      <div className="text-[11px] text-white/50 mt-1">ناطر تأكيد ستاند</div>
                    </div>
                    <div className="bg-[#0F0F0F] rounded-2xl p-3">
                      <div className="text-lg font-black">{driver.withDriver}</div>
                      <div className="text-[11px] text-white/50 mt-1">باقي معو</div>
                    </div>
                  </div>

                  <div>
                    <h2 className="font-black mb-3">قبض وما تحاسب</h2>

                    {driver.unsettled.length === 0 && (
                      <div className="text-sm text-white/40">ما في شي ناطر محاسبة</div>
                    )}

                    <div className="space-y-2">
                      {driver.unsettled.map(function (item) {
                        return (
                          <div
                            key={item["Movement ID"]}
                            className="bg-[#0F0F0F] rounded-2xl p-4 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="font-black">{item["Shipment Number"]}</div>
                              <div className="text-sm text-white/60 mt-1">
                                {item["Customer Name"]}
                                {item["Area"] ? " - " + item["Area"] : ""}
                              </div>
                              <div className="text-sm font-bold text-[#FFD700] mt-1">
                                {formatMoney(item["COD Amount"], item["COD Currency"])}
                              </div>
                            </div>

                            <button
                              onClick={function () {
                                settle(item["Movement ID"])
                              }}
                              disabled={settling === item["Movement ID"]}
                              className="shrink-0 px-5 py-3 rounded-2xl bg-green-600 text-white font-black disabled:opacity-50"
                            >
                              {settling === item["Movement ID"] ? "..." : "استلمت"}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  <div>
                    <h2 className="font-black mb-3">شو صار اليوم</h2>

                    {driver.todayList.length === 0 && (
                      <div className="text-sm text-white/40">ما في حركات اليوم</div>
                    )}

                    <div className="space-y-2">
                      {driver.todayList.map(function (item) {
                        return (
                          <div
                            key={item["Movement ID"]}
                            className="bg-[#0F0F0F] rounded-2xl p-4"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="font-black">{item["Shipment Number"]}</div>
                              <div className="text-sm font-bold">
                                {item["Movement Type"]}
                                {item["Movement Type"] === "تسليم زبون" && item["Settled"]
                                  ? " - تحاسب"
                                  : ""}
                              </div>
                            </div>

                            <div className="text-sm text-white/60 mt-1">
                              {item["Customer Name"]}
                              {item["Area"] ? " - " + item["Area"] : ""}
                            </div>

                            <div className="text-sm mt-1">
                              {formatMoney(item["COD Amount"], item["COD Currency"])}
                            </div>

                            {item["Note"] && (
                              <div className="text-sm text-white/50 mt-1">
                                {item["Note"]}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>

                </div>
              )}
            </div>
          )
        })}

      </div>
    </div>
  )
}
