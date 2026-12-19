"use client"

import { useEffect, useState } from "react"

export default function ExpressTradersPage() {
  const [traders, setTraders] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(false)

  const [form, setForm] = useState({
    "Name": "",
    "Type": "تاجر",
    "Has Registration": "No",
    "Registration Number": "",
    "Contact Person": "",
    "Phone 1": "",
    "Phone 2": "",
    "Address": "",
    "Area": "",
    "Lat": "",
    "Lng": "",
    "Payment Method": "Cash",
    "Payment Agreement": "عالتوصيل",
    "Agreement Note": ""
  })

  async function loadTraders() {
    const res = await fetch("/api/admin/express/traders")
    const data = await res.json()
    if (data.traders) setTraders(data.traders)
  }

  useEffect(() => {
    loadTraders()
  }, [])

  function updateField(name, value) {
    setForm(function (oldForm) {
      return { ...oldForm, [name]: value }
    })
  }

  async function addTrader() {
    if (!form["Name"] || !form["Contact Person"] || !form["Phone 1"]) {
      alert("ناقص اسم المتجر او المسؤول او التلفون")
      return
    }

    if (form["Has Registration"] === "Yes" && !form["Registration Number"]) {
      alert("عندو سجل، حط رقم السجل")
      return
    }

    setLoading(true)

    const res = await fetch("/api/admin/express/traders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form)
    })

    const data = await res.json()
    setLoading(false)

    if (!res.ok) {
      alert(data.error || "صار في غلط")
      return
    }

    setShowForm(false)
    setForm({
      "Name": "",
      "Type": "تاجر",
      "Has Registration": "No",
      "Registration Number": "",
      "Contact Person": "",
      "Phone 1": "",
      "Phone 2": "",
      "Address": "",
      "Area": "",
      "Lat": "",
      "Lng": "",
      "Payment Method": "Cash",
      "Payment Agreement": "عالتوصيل",
      "Agreement Note": ""
    })
    loadTraders()
  }

  async function toggleStatus(trader) {
    const newStatus = trader["Status"] === "Active" ? "Inactive" : "Active"

    const res = await fetch("/api/admin/express/traders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        "Trader ID": trader["Trader ID"],
        "Status": newStatus
      })
    })

    if (!res.ok) {
      const data = await res.json()
      alert(data.error || "صار في غلط")
      return
    }

    loadTraders()
  }

    return (
    <div dir="rtl" className="min-h-screen bg-neutral-100 p-4">
      <style>{`
        input, select {
          background: white;
          color: black;
        }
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
            <div className="text-sm text-neutral-300">متاجر Express</div>
          </div>
          <img src="/logo.png" alt="MD Marketplace" style={{ width: "52px", height: "auto" }} />
        </div>

        <button
          onClick={() => setShowForm(!showForm)}
          className="w-full bg-amber-500 text-black p-4 rounded-2xl font-black text-lg mb-4"
        >
          {showForm ? "سكّر الفورم" : "زيد متجر جديد"}
        </button>

        {showForm && (
          <div className="bg-white text-black rounded-3xl shadow-lg p-5 space-y-3 mb-4">
            <label className="block font-bold">
              اسم المتجر / الصفحة / الشركة *
              <input className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1" value={form["Name"]}
                onChange={(e) => updateField("Name", e.target.value)} />
            </label>

            <label className="block font-bold">
              النوع *
              <select className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1" value={form["Type"]}
                onChange={(e) => updateField("Type", e.target.value)}>
                <option value="تاجر">تاجر</option>
                <option value="صفحة أونلاين">صفحة أونلاين</option>
                <option value="شركة شحن">شركة شحن</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block font-bold">
                عندو سجل؟
                <select className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1" value={form["Has Registration"]}
                  onChange={(e) => updateField("Has Registration", e.target.value)}>
                  <option value="No">لا</option>
                  <option value="Yes">ايه</option>
                </select>
              </label>

              <label className="block font-bold">
                رقم السجل
                <input className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1" value={form["Registration Number"]}
                  onChange={(e) => updateField("Registration Number", e.target.value)} />
              </label>
            </div>

            <label className="block font-bold">
              اسم المسؤول *
              <input className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1" value={form["Contact Person"]}
                onChange={(e) => updateField("Contact Person", e.target.value)} />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block font-bold">
                تلفون 1 *
                <input className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1" value={form["Phone 1"]}
                  onChange={(e) => updateField("Phone 1", e.target.value)} />
              </label>

              <label className="block font-bold">
                تلفون 2
                <input className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1" value={form["Phone 2"]}
                  onChange={(e) => updateField("Phone 2", e.target.value)} />
              </label>
            </div>

            <label className="block font-bold">
              عنوان الاستلام من عندو
              <input className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1" value={form["Address"]}
                onChange={(e) => updateField("Address", e.target.value)} />
            </label>

            <label className="block font-bold">
              المنطقة
              <input className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1" placeholder="مثلا القبة" value={form["Area"]}
                onChange={(e) => updateField("Area", e.target.value)} />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block font-bold">
                Lat
                <input type="number" className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1" value={form["Lat"]}
                  onChange={(e) => updateField("Lat", e.target.value)} />
              </label>

              <label className="block font-bold">
                Lng
                <input type="number" className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1" value={form["Lng"]}
                  onChange={(e) => updateField("Lng", e.target.value)} />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block font-bold">
                طريقة الدفع
                <select className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1" value={form["Payment Method"]}
                  onChange={(e) => updateField("Payment Method", e.target.value)}>
                  <option value="Cash">Cash</option>
                  <option value="Wish">Wish</option>
                </select>
              </label>

              <label className="block font-bold">
                اتفاقية الدفع
                <select className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1" value={form["Payment Agreement"]}
                  onChange={(e) => updateField("Payment Agreement", e.target.value)}>
                  <option value="يومي">يومي</option>
                  <option value="عالتوصيل">عالتوصيل</option>
                  <option value="آخر أسبوع">آخر أسبوع</option>
                  <option value="شهري">شهري</option>
                </select>
              </label>
            </div>

            <label className="block font-bold">
              ملاحظة الاتفاقية
              <input className="w-full border-2 border-neutral-200 p-3 rounded-2xl mt-1" value={form["Agreement Note"]}
                onChange={(e) => updateField("Agreement Note", e.target.value)} />
            </label>

            <button
              disabled={loading}
              onClick={addTrader}
              className="w-full bg-green-600 text-white p-4 rounded-2xl font-black text-lg"
            >
              {loading ? "عم نزيد..." : "زيد المتجر"}
            </button>
          </div>
        )}

        <div className="space-y-3">
          {traders.map(function (trader) {
            return (
              <div key={trader["Trader ID"]} className="bg-white text-black rounded-3xl shadow-lg p-5">
                <div className="flex justify-between items-center">
                  <div className="font-black text-lg">{trader["Name"]}</div>
                  <div className={trader["Status"] === "Active"
                    ? "bg-green-100 text-green-700 px-3 py-1 rounded-full font-black text-sm"
                    : "bg-red-100 text-red-700 px-3 py-1 rounded-full font-black text-sm"}>
                    {trader["Status"] === "Active" ? "شغّال" : "موقّف"}
                  </div>
                </div>

                <div className="divide-y mt-2">
                  <div className="flex justify-between py-2">
                    <span className="text-neutral-500">النوع</span>
                    <span className="font-black">{trader["Type"]}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-neutral-500">المنطقة</span>
                    <span className="font-black">{trader["Area"]}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-neutral-500">المسؤول</span>
                    <span className="font-black">{trader["Contact Person"]}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-neutral-500">التلفون</span>
                    <span className="font-black" dir="ltr">{trader["Phone 1"]}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-neutral-500">الدفع</span>
                    <span className="font-black">{trader["Payment Method"]} - {trader["Payment Agreement"]}</span>
                  </div>
                </div>

                <button
                  onClick={() => toggleStatus(trader)}
                  className="w-full border-2 border-neutral-200 p-3 rounded-2xl font-black mt-3"
                >
                  {trader["Status"] === "Active" ? "وقّف المتجر" : "فعّل المتجر"}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
