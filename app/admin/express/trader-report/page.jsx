"use client"
export const dynamic = "force-dynamic"

import { useEffect, useState } from "react"
import Link from "next/link"

export default function TraderReportPage() {
  const [traders, setTraders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [openTrader, setOpenTrader] = useState("")
  const [selected, setSelected] = useState({})
  const [paidAmount, setPaidAmount] = useState("")
  const [note, setNote] = useState("")
  const [paying, setPaying] = useState(false)
  const [statement, setStatement] = useState(null)

  useEffect(function () {
    load()
  }, [])

  async function load() {
    setLoading(true)
    setError("")

    try {
      const res = await fetch("/api/admin/express/trader-report", {
        credentials: "include",
        cache: "no-store"
      })
      const data = await res.json()

      if (!res.ok) {
        setError(data.error || "صار في غلط")
        setLoading(false)
        return
      }

      setTraders(data.traders || [])
    } catch (err) {
      setError("ما قدرنا نجيب التقرير")
    }

    setLoading(false)
  }

  function dueOrders(trader) {
    return trader.orders.filter(function (order) {
      return order["Status"] === "Delivered" && !order["Trader Payment ID"]
    })
  }

  function undeliveredOrders(trader) {
    return trader.orders.filter(function (order) {
      return order["Status"] !== "Delivered"
    })
  }

  function totalByCurrency(list, currency) {
    return list
      .filter(function (order) {
        return (order["COD Currency"] || "USD") === currency
      })
      .reduce(function (sum, order) {
        return sum + Number(order["COD Amount"] || 0)
      }, 0)
  }

  function formatMoney(amount, currency) {
    return Number(amount || 0).toLocaleString("en-US") + " " + currency
  }

  function statusArabic(status) {
    if (status === "Received") return "استلمناه"
    if (status === "In Warehouse") return "بالمستودع"
    if (status === "Sorting") return "عم ينفرز"
    if (status === "With Driver") return "مع السائق"
    if (status === "Return Pending") return "ناطر تأكيد ستاند"
    if (status === "Delivered") return "تسلّم"
    if (status === "Returned") return "رجع"
    if (status === "Rejected") return "مرفوض"
    return status
  }

  function toggleOrder(receivingId) {
    const copy = { ...selected }
    if (copy[receivingId]) {
      delete copy[receivingId]
    } else {
      copy[receivingId] = true
    }
    setSelected(copy)
  }

  async function pay(trader) {
    const chosen = dueOrders(trader).filter(function (order) {
      return selected[order["Receiving ID"]]
    })

    if (chosen.length === 0) {
      alert("حدد أوردر واحد عالأقل")
      return
    }
    if (paidAmount === "" || isNaN(Number(paidAmount))) {
      alert("اكتب المبلغ المدفوع")
      return
    }

    const currencies = chosen.map(function (order) {
      return order["COD Currency"] || "USD"
    })
    if (currencies.includes("USD") && currencies.includes("LBP")) {
      alert("ما فيك تخلط USD و LBP بنفس الدفعة")
      return
    }

    const ok = window.confirm("دفعت للتاجر؟ رح يتسكرو الأوردرات المحددة")
    if (!ok) return

    setPaying(true)

    try {
      const res = await fetch("/api/admin/express/trader-report", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          "Trader ID": trader["Trader ID"],
          "Receiving IDs": chosen.map(function (order) {
            return order["Receiving ID"]
          }),
          "Paid Amount": Number(paidAmount),
          "Note": note
        })
      })
      const data = await res.json()

      if (!res.ok) {
        alert(data.error || "صار في غلط")
        setPaying(false)
        return
      }

      setSelected({})
      setPaidAmount("")
      setNote("")
      setStatement({
        traderName: trader.Name,
        payment: data.payment,
        orders: data.orders
      })
      await load()
    } catch (err) {
      alert("ما قدرنا ندفع")
    }

    setPaying(false)
  }

  function reprint(trader, payment) {
    const orders = trader.orders.filter(function (order) {
      return order["Trader Payment ID"] === payment["Payment ID"]
    })
    setStatement({
      traderName: trader.Name,
      payment: payment,
      orders: orders
    })
  }

  const sortedTraders = [...traders].sort(function (a, b) {
    const dueA = dueOrders(a)
    const dueB = dueOrders(b)
    if (dueB.length !== dueA.length) return dueB.length - dueA.length
    return totalByCurrency(dueB, "USD") - totalByCurrency(dueA, "USD")
  })

  return (
    <div className="min-h-screen bg-[#0F0F0F] text-white p-4">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #statement, #statement * { visibility: visible; }
          #statement {
            position: absolute;
            top: 0;
            right: 0;
            left: 0;
            background: white;
            color: black;
          }
          #statement button { display: none; }
        }
      `}</style>

      <div className="max-w-3xl mx-auto space-y-4 print-hide">

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black">ريبورت التجار</h1>
            <p className="text-sm text-white/50 mt-1">MD Express - Trader Report</p>
          </div>
          <Link
            href="/admin/dashboard"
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

        {statement && (
          <div id="statement" className="bg-white text-black rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-black text-xl">MD Express</div>
                <div className="font-bold">كشف حساب</div>
              </div>
              <img src="/logo.png" alt="MD" style={{ width: "52px", height: "auto" }} />
            </div>

            <div className="mt-4 space-y-1 text-sm">
              <div>التاجر: <b>{statement.traderName}</b></div>
              <div>رقم الدفعة: <b>{statement.payment["Payment Number"]}</b></div>
              <div>
                التاريخ:{" "}
                <b>
                  {new Date(statement.payment["Created Date"]).toLocaleString("ar-LB")}
                </b>
              </div>
            </div>

            <div className="mt-4 border-t border-b divide-y">
              {statement.orders.map(function (order) {
                return (
                  <div
                    key={order["Receiving ID"]}
                    className="py-2 flex items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <div className="font-black" dir="ltr">
                        {order["Shipment Number"]}
                      </div>
                      <div>{order["Customer Name"]} - {order["Area"] || ""}</div>
                    </div>
                    <div className="font-black">
                      {formatMoney(order["COD Amount"], order["COD Currency"])}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="mt-4 space-y-1">
              <div className="flex justify-between">
                <span>مجموع الوصولات</span>
                <b>
                  {formatMoney(
                    statement.payment["Total Amount"],
                    statement.payment["Currency"]
                  )}
                </b>
              </div>
              <div className="flex justify-between">
                <span>كلفة توصيل</span>
                <b>
                  {formatMoney(
                    statement.payment["Delivery Cost"],
                    statement.payment["Currency"]
                  )}
                </b>
              </div>
              <div className="flex justify-between text-lg">
                <span className="font-black">المبلغ المدفوع</span>
                <b>
                  {formatMoney(
                    statement.payment["Paid Amount"],
                    statement.payment["Currency"]
                  )}
                </b>
              </div>
              {statement.payment["Note"] && (
                <div className="text-sm">ملاحظة: {statement.payment["Note"]}</div>
              )}
            </div>

            <button
              onClick={function () { window.print() }}
              className="w-full bg-green-600 text-white p-3 rounded-2xl font-black mt-4"
            >
              اطبع الكشف
            </button>
            <button
              onClick={function () { setStatement(null) }}
              className="w-full bg-black text-white p-3 rounded-2xl font-black mt-2"
            >
              سكّر
            </button>
          </div>
        )}

        {loading && (
          <div className="text-center py-10 text-white/50">عم نجيب التقرير...</div>
        )}

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-300 rounded-3xl p-4">
            {error}
          </div>
        )}

        {!loading && !error && traders.length === 0 && (
          <div className="text-center py-10 text-white/50">ما في تجار</div>
        )}

        {sortedTraders.map(function (trader) {
          const isOpen = openTrader === trader["Trader ID"]
          const due = dueOrders(trader)
          const undelivered = undeliveredOrders(trader)
          const chosen = due.filter(function (order) {
            return selected[order["Receiving ID"]]
          })

          return (
            <div
              key={trader["Trader ID"]}
              className="bg-[#141414] border border-white/[0.06] rounded-3xl overflow-hidden"
            >
              <button
                onClick={function () {
                  if (isOpen) {
                    setOpenTrader("")
                  } else {
                    setOpenTrader(trader["Trader ID"])
                    setSelected({})
                    setPaidAmount("")
                    setNote("")
                  }
                }}
                className="w-full text-right p-5"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-lg font-black">{trader.Name}</div>
                    <div className="text-sm text-white/50 mt-1">{trader.Phone}</div>
                  </div>
                  <div className="text-2xl">{isOpen ? "−" : "+"}</div>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                  <div className="bg-[#0F0F0F] rounded-2xl p-3">
                    <div className="text-xl font-black">{trader.orders.length}</div>
                    <div className="text- text-white/50 mt-1">المجموع الكلي</div>
                  </div>
                  <div className="bg-[#0F0F0F] rounded-2xl p-3">
                    <div className="text-xl font-black text-[#FFD700]">{due.length}</div>
                    <div className="text- text-white/50 mt-1">مستحق</div>
                  </div>
                  <div className="bg-[#0F0F0F] rounded-2xl p-3">
                    <div className="text-xl font-black">{undelivered.length}</div>
                    <div className="text- text-white/50 mt-1">غير مستلم</div>
                  </div>
                </div>

                {due.length > 0 && (
                  <div className="mt-3 text-sm font-bold text-[#FFD700]">
                    {totalByCurrency(due, "USD") > 0 && (
                      <span>{formatMoney(totalByCurrency(due, "USD"), "USD")} </span>
                    )}
                    {totalByCurrency(due, "LBP") > 0 && (
                      <span>{formatMoney(totalByCurrency(due, "LBP"), "LBP")}</span>
                    )}
                  </div>
                )}
              </button>

              {isOpen && (
                <div className="border-t border-white/[0.06] p-5 space-y-6">

                  <div className="grid grid-cols-1 gap-2 text-sm">
                    <div className="bg-[#0F0F0F] rounded-2xl p-3 flex justify-between">
                      <span>المجموع الكلي</span>
                      <b>
                        {formatMoney(totalByCurrency(trader.orders, "USD"), "USD")}
                        {" / "}
                        {formatMoney(totalByCurrency(trader.orders, "LBP"), "LBP")}
                      </b>
                    </div>
                    <div className="bg-[#0F0F0F] rounded-2xl p-3 flex justify-between">
                      <span>مجموع المستحق</span>
                      <b className="text-[#FFD700]">
                        {formatMoney(totalByCurrency(due, "USD"), "USD")}
                        {" / "}
                        {formatMoney(totalByCurrency(due, "LBP"), "LBP")}
                      </b>
                    </div>
                    <div className="bg-[#0F0F0F] rounded-2xl p-3 flex justify-between">
                      <span>مجموع غير المستلم</span>
                      <b>
                        {formatMoney(totalByCurrency(undelivered, "USD"), "USD")}
                        {" / "}
                        {formatMoney(totalByCurrency(undelivered, "LBP"), "LBP")}
                      </b>
                    </div>
                  </div>

                  <div>
                    <h2 className="font-black mb-3">أوردرات مستحقة</h2>
                    {due.length === 0 && (
                      <div className="text-sm text-white/40">ما في مستحق</div>
                    )}
                    <div className="space-y-2">
                      {due.map(function (order) {
                        const checked = !!selected[order["Receiving ID"]]
                        return (
                          <label
                            key={order["Receiving ID"]}
                            className="bg-[#0F0F0F] rounded-2xl p-4 flex items-center gap-3 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={function () {
                                toggleOrder(order["Receiving ID"])
                              }}
                              className="w-6 h-6 shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="font-black" dir="ltr">
                                {order["Shipment Number"]}
                              </div>
                              <div className="text-sm text-white/60 mt-1">
                                {order["Customer Name"]}
                                {order["Area"] ? " - " + order["Area"] : ""}
                              </div>
                            </div>
                            <div className="font-black text-[#FFD700]">
                              {formatMoney(order["COD Amount"], order["COD Currency"])}
                            </div>
                          </label>
                        )
                      })}
                    </div>

                    {chosen.length > 0 && (
                      <div className="mt-4 bg-[#0F0F0F] rounded-2xl p-4 space-y-3">
                        <div className="flex justify-between font-black">
                          <span>مجموع المحددين ({chosen.length})</span>
                          <span>
                            {totalByCurrency(chosen, "USD") > 0 &&
                              formatMoney(totalByCurrency(chosen, "USD"), "USD") + " "}
                            {totalByCurrency(chosen, "LBP") > 0 &&
                              formatMoney(totalByCurrency(chosen, "LBP"), "LBP")}
                          </span>
                        </div>
                        <input
                          type="number"
                          value={paidAmount}
                          onChange={function (e) { setPaidAmount(e.target.value) }}
                          placeholder="المبلغ المدفوع"
                          className="w-full bg-[#141414] border border-white/10 p-3 rounded-2xl text-white"
                        />
                        <input
                          type="text"
                          value={note}
                          onChange={function (e) { setNote(e.target.value) }}
                          placeholder="ملاحظة (اختياري)"
                          className="w-full bg-[#141414] border border-white/10 p-3 rounded-2xl text-white"
                        />
                        <button
                          onClick={function () { pay(trader) }}
                          disabled={paying}
                          className="w-full py-3 rounded-2xl bg-green-600 text-white font-black disabled:opacity-50"
                        >
                          {paying ? "..." : "دفعت"}
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <h2 className="font-black mb-3">أوردرات غير مستلمة</h2>
                    {undelivered.length === 0 && (
                      <div className="text-sm text-white/40">ما في غير مستلم</div>
                    )}
                    <div className="space-y-2">
                      {undelivered.map(function (order) {
                        return (
                          <div
                            key={order["Receiving ID"]}
                            className="bg-[#0F0F0F] rounded-2xl p-4 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="font-black" dir="ltr">
                                {order["Shipment Number"]}
                              </div>
                              <div className="text-sm text-white/60 mt-1">
                                {order["Customer Name"]}
                                {order["Area"] ? " - " + order["Area"] : ""}
                              </div>
                              <div className="text- text-white/40 mt-1">
                                {statusArabic(order["Status"])}
                              </div>
                            </div>
                            <div className="font-black">
                              {formatMoney(order["COD Amount"], order["COD Currency"])}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  <div>
                    <h2 className="font-black mb-3">الأرشيف - دفعات سابقة</h2>
                    {trader.payments.length === 0 && (
                      <div className="text-sm text-white/40">ما في دفعات بعد</div>
                    )}
                    <div className="space-y-2">
                      {trader.payments.map(function (payment) {
                        return (
                          <div
                            key={payment["Payment ID"]}
                            className="bg-[#0F0F0F] rounded-2xl p-4"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="font-black">
                                دفعة {payment["Payment Number"]}
                              </div>
                              <div className="text-sm text-white/50">
                                {new Date(payment["Created Date"]).toLocaleDateString("ar-LB")}
                              </div>
                            </div>
                            <div className="text-sm mt-2 space-y-1">
                              <div className="flex justify-between">
                                <span>مجموع الوصولات</span>
                                <b>{formatMoney(payment["Total Amount"], payment["Currency"])}</b>
                              </div>
                              <div className="flex justify-between">
                                <span>كلفة توصيل</span>
                                <b>{formatMoney(payment["Delivery Cost"], payment["Currency"])}</b>
                              </div>
                              <div className="flex justify-between">
                                <span>المدفوع</span>
                                <b className="text-green-400">
                                  {formatMoney(payment["Paid Amount"], payment["Currency"])}
                                </b>
                              </div>
                            </div>
                            <button
                              onClick={function () { reprint(trader, payment) }}
                              className="w-full mt-3 py-2 rounded-2xl bg-[#141414] border border-white/10 font-black text-sm"
                            >
                              اطبع الكشف
                            </button>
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
