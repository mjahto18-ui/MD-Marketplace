"use client"
export const dynamic = "force-dynamic"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Package, Truck, Warehouse, CheckCircle2, Wallet,
  Search, LogOut, Phone, MapPin, Receipt, Clock
} from "lucide-react"

function statusArabic(status) {
  if (status === "Received") return "استلمناه"
  if (status === "In Warehouse") return "بالمستودع"
  if (status === "Sorting") return "عم ينفرز"
  if (status === "With Driver") return "مع السائق"
  if (status === "Return Pending") return "راجع عالمستودع"
  if (status === "Delivered") return "تسلّم"
  if (status === "Returned") return "رجع"
  if (status === "Rejected") return "مرفوض"
  return status || "-"
}

function statusColor(status) {
  if (status === "Delivered") return "bg-emerald-100 text-emerald-800"
  if (status === "With Driver") return "bg-blue-100 text-blue-800"
  if (status === "Returned" || status === "Rejected") return "bg-red-100 text-red-800"
  if (status === "Return Pending") return "bg-orange-100 text-orange-800"
  return "bg-amber-100 text-amber-800"
}

function money(amount, currency) {
  const value = Number(amount || 0)
  if (currency === "LBP") return value.toLocaleString("en-US") + " ل.ل"
  return "$" + value.toLocaleString("en-US")
}

function dateText(value) {
  if (!value) return "-"
  const d = new Date(value)
  return d.toLocaleDateString("ar-LB") + " - " + d.toLocaleTimeString("ar-LB", { hour: "2-digit", minute: "2-digit" })
}

export default function TraderOwnerPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [trader, setTrader] = useState(null)
  const [orders, setOrders] = useState([])
  const [payments, setPayments] = useState([])
  const [tab, setTab] = useState("orders")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("الكل")

  useEffect(function () {
    loadData()
  }, [])

  async function loadData() {
    setLoading(true)
    setError("")
    try {
      const res = await fetch("/api/trader-owner", { cache: "no-store" })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || "صار خطأ")
        setLoading(false)
        return
      }
      setTrader(data.trader)
      setOrders(data.orders || [])
      setPayments(data.payments || [])
    } catch (e) {
      setError("خطأ اتصال")
    }
    setLoading(false)
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" })
    router.push("/admin/login")
  }

  function orderStatus(order) {
    return order["Inventory Status"] || order["Status"]
  }

  function countByStatus(status) {
    return orders.filter(function (order) {
      return orderStatus(order) === status
    }).length
  }

  // المستحق - تسلم وبعد ما اندفع
  const dueOrders = orders.filter(function (order) {
    return order["Status"] === "Delivered" && !order["Trader Payment ID"]
  })
  const dueUSD = dueOrders
    .filter(function (order) { return (order["COD Currency"] || "USD") === "USD" })
    .reduce(function (sum, order) { return sum + Number(order["COD Amount"] || 0) }, 0)
  const dueLBP = dueOrders
    .filter(function (order) { return order["COD Currency"] === "LBP" })
    .reduce(function (sum, order) { return sum + Number(order["COD Amount"] || 0) }, 0)

  const filteredOrders = orders.filter(function (order) {
    const text = (
      (order["Shipment Number"] || "") + " " +
      (order["Customer Name"] || "") + " " +
      (order["Customer Phone"] || "")
    ).toLowerCase()
    const matchSearch = text.includes(search.toLowerCase())
    const matchStatus = statusFilter === "الكل" || orderStatus(order) === statusFilter
    return matchSearch && matchStatus
  })

  if (loading) {
    return (
      <div dir="rtl" className="min-h-screen bg-neutral-100 flex items-center justify-center">
        <div className="text-center">
          <Package className="w-10 h-10 mx-auto text-amber-600 animate-pulse" />
          <div className="mt-3 font-black text-neutral-700">عم نجهز صفحتك...</div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div dir="rtl" className="min-h-screen bg-neutral-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow p-6 text-center max-w-sm w-full">
          <div className="font-black text-red-700">{error}</div>
          <button onClick={loadData} className="mt-4 bg-neutral-900 text-white px-5 py-2 rounded-xl font-bold">
            جرب مرة تانية
          </button>
        </div>
      </div>
    )
  }

  return (
    <div dir="rtl" className="min-h-screen bg-neutral-100 pb-10">

      {/* الراس */}
      <div className="bg-neutral-950 text-white">
        <div className="max-w-3xl mx-auto px-4 pt-6 pb-8">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-amber-400 font-black text-sm tracking-wide">MD EXPRESS</div>
              <h1 className="text-2xl font-black mt-1">{trader?.["Name"]}</h1>
              <div className="text-neutral-400 text-sm mt-1">
                {trader?.["Type"]}
                {trader?.["Payment Agreement"] ? " - الدفع " + trader["Payment Agreement"] : ""}
                {trader?.["Payment Method"] ? " - " + trader["Payment Method"] : ""}
              </div>
            </div>
            <button onClick={logout} className="flex items-center gap-1 bg-white/10 hover:bg-white/20 px-3 py-2 rounded-xl text-sm font-bold">
              <LogOut className="w-4 h-4" />
              خروج
            </button>
          </div>

          {/* المستحق */}
          <div className="mt-6 bg-gradient-to-l from-amber-500 to-amber-400 text-neutral-950 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="text-sm font-bold">المستحق إلك</div>
              <div className="text-xs font-bold opacity-70">{dueOrders.length} طرد تسلّم وبعد ما اندفع</div>
            </div>
            <div className="text-left">
              <div className="text-2xl font-black">{money(dueUSD, "USD")}</div>
              {dueLBP > 0 && <div className="font-black">{money(dueLBP, "LBP")}</div>}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 -mt-4">

        {/* ملخص الحالات */}
        <div className="grid grid-cols-4 gap-2">
          <div className="bg-white rounded-2xl shadow-sm p-3 text-center">
            <Warehouse className="w-5 h-5 mx-auto text-amber-600" />
            <div className="font-black text-lg mt-1">{countByStatus("In Warehouse") + countByStatus("Received")}</div>
            <div className="text- font-bold text-neutral-500">بالمستودع</div>
          </div>
          <div className="bg-white rounded-2xl shadow-sm p-3 text-center">
            <Package className="w-5 h-5 mx-auto text-amber-600" />
            <div className="font-black text-lg mt-1">{countByStatus("Sorting")}</div>
            <div className="text- font-bold text-neutral-500">عم ينفرز</div>
          </div>
          <div className="bg-white rounded-2xl shadow-sm p-3 text-center">
            <Truck className="w-5 h-5 mx-auto text-blue-600" />
            <div className="font-black text-lg mt-1">{countByStatus("With Driver")}</div>
            <div className="text- font-bold text-neutral-500">مع السائق</div>
          </div>
          <div className="bg-white rounded-2xl shadow-sm p-3 text-center">
            <CheckCircle2 className="w-5 h-5 mx-auto text-emerald-600" />
            <div className="font-black text-lg mt-1">{countByStatus("Delivered")}</div>
            <div className="text- font-bold text-neutral-500">تسلّم</div>
          </div>
        </div>

        {/* تبويبات */}
        <div className="mt-4 bg-white rounded-2xl shadow-sm p-1 grid grid-cols-2 gap-1">
          <button
            onClick={function () { setTab("orders") }}
            className={tab === "orders" ? "bg-neutral-950 text-white rounded-xl py-2 font-black flex items-center justify-center gap-2" : "rounded-xl py-2 font-black text-neutral-500 flex items-center justify-center gap-2"}
          >
            <Package className="w-4 h-4" />
            طلباتي ({orders.length})
          </button>
          <button
            onClick={function () { setTab("payments") }}
            className={tab === "payments" ? "bg-neutral-950 text-white rounded-xl py-2 font-black flex items-center justify-center gap-2" : "rounded-xl py-2 font-black text-neutral-500 flex items-center justify-center gap-2"}
          >
            <Wallet className="w-4 h-4" />
            دفعاتي ({payments.length})
          </button>
        </div>

        {tab === "orders" && (
          <div>
            {/* بحث وفلتر */}
            <div className="mt-3 flex gap-2">
              <div className="flex-1 bg-white rounded-xl shadow-sm flex items-center gap-2 px-3">
                <Search className="w-4 h-4 text-neutral-400" />
                <input
                  value={search}
                  onChange={function (e) { setSearch(e.target.value) }}
                  placeholder="ابحث برقم الشحنة أو اسم الزبون"
                  className="w-full py-3 outline-none text-sm font-bold"
                />
              </div>
              <select
                value={statusFilter}
                onChange={function (e) { setStatusFilter(e.target.value) }}
                className="bg-white rounded-xl shadow-sm px-3 font-bold text-sm outline-none"
              >
                <option value="الكل">الكل</option>
                <option value="Received">استلمناه</option>
                <option value="In Warehouse">بالمستودع</option>
                <option value="Sorting">عم ينفرز</option>
                <option value="With Driver">مع السائق</option>
                <option value="Return Pending">راجع عالمستودع</option>
                <option value="Delivered">تسلّم</option>
                <option value="Returned">رجع</option>
              </select>
            </div>

            {/* لستة الطلبات */}
            <div className="mt-3 space-y-2">
              {filteredOrders.length === 0 && (
                <div className="bg-white rounded-2xl shadow-sm p-8 text-center text-neutral-500 font-bold">
                  ما في طلبات
                </div>
              )}
              {filteredOrders.map(function (order) {
                return (
                  <div key={order["Receiving ID"]} className="bg-white rounded-2xl shadow-sm p-4">
                    <div className="flex items-center justify-between">
                      <div className="font-black" dir="ltr">{order["Shipment Number"]}</div>
                      <div className={"px-3 py-1 rounded-full text-xs font-black " + statusColor(orderStatus(order))}>
                        {statusArabic(orderStatus(order))}
                      </div>
                    </div>
                    <div className="mt-3 space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span className="text-neutral-500 font-bold">الزبون</span>
                        <span className="font-black">{order["Customer Name"] || "-"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-500 font-bold flex items-center gap-1"><Phone className="w-3 h-3" /> التلفون</span>
                        <span className="font-black" dir="ltr">{order["Customer Phone"] || "-"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-500 font-bold flex items-center gap-1"><MapPin className="w-3 h-3" /> المنطقة</span>
                        <span className="font-black">{order["Area"] || "-"}</span>
                      </div>
                      {order["Customer Address"] && (
                        <div className="flex justify-between gap-4">
                          <span className="text-neutral-500 font-bold">العنوان</span>
                          <span className="font-bold text-left">{order["Customer Address"]}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-neutral-500 font-bold flex items-center gap-1"><Clock className="w-3 h-3" /> الاستلام</span>
                        <span className="font-bold">{dateText(order["Created Date"])}</span>
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t flex items-center justify-between">
                      <span className="text-sm font-bold text-neutral-500">المبلغ عند التسليم</span>
                      <span className="font-black text-lg">{money(order["COD Amount"], order["COD Currency"])}</span>
                    </div>
                    {order["Status"] === "Delivered" && (
                      <div className="mt-1 text-left text-xs font-black">
                        {order["Trader Payment ID"]
                          ? <span className="text-emerald-700">اندفع إلك</span>
                          : <span className="text-amber-700">بعد ما اندفع</span>}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {tab === "payments" && (
          <div className="mt-3 space-y-2">
            {payments.length === 0 && (
              <div className="bg-white rounded-2xl shadow-sm p-8 text-center text-neutral-500 font-bold">
                ما في دفعات بعد
              </div>
            )}
            {payments.map(function (payment) {
              return (
                <div key={payment["Payment ID"]} className="bg-white rounded-2xl shadow-sm p-4">
                  <div className="flex items-center justify-between">
                    <div className="font-black flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-amber-600" />
                      دفعة رقم {payment["Payment Number"]}
                    </div>
                    <div className="text-xs font-bold text-neutral-500">{dateText(payment["Created Date"])}</div>
                  </div>
                  <div className="mt-3 space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-neutral-500 font-bold">مجموع الوصولات</span>
                      <span className="font-black">{money(payment["Total Amount"], payment["Currency"])}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-500 font-bold">كلفة التوصيل</span>
                      <span className="font-black">{money(payment["Delivery Cost"], payment["Currency"])}</span>
                    </div>
                    {payment["Note"] && (
                      <div className="flex justify-between gap-4">
                        <span className="text-neutral-500 font-bold">ملاحظة</span>
                        <span className="font-bold text-left">{payment["Note"]}</span>
                      </div>
                    )}
                  </div>
                  <div className="mt-3 pt-3 border-t flex items-center justify-between">
                    <span className="text-sm font-bold text-neutral-500">قبضت</span>
                    <span className="font-black text-lg text-emerald-700">{money(payment["Paid Amount"], payment["Currency"])}</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <div className="mt-8 text-center text-xs font-bold text-neutral-400">
          MD Express - صفحة التاجر
        </div>
      </div>
    </div>
  )
}
