"use client"

import { useEffect, useRef, useState } from "react"
import { createClient } from "@supabase/supabase-js"
import { QRCodeCanvas } from "qrcode.react"
import JsBarcode from "jsbarcode"

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)

export default function ExpressReceivingPage() {
  const [traders, setTraders] = useState([])
  const [showConfirm, setShowConfirm] = useState(false)
  const [shipmentNumber, setShipmentNumber] = useState("")
  const [loading, setLoading] = useState(false)
  const [weightUnit, setWeightUnit] = useState("kg")
  const barcodeRef = useRef(null)

  const [form, setForm] = useState({
    "Trader ID": "",
    "Receipt Number": "",
    "Customer Name": "",
    "Customer Phone": "",
    "Customer Address": "",
    "Area": "",
    "Note": "",
    "Items Description": "",
    "Quantity": 1,
    "Weight Declared": "",
    "Weight Actual": "",
    "Fragile": "No",
    "COD Amount": "",
    "COD Currency": "USD",
    "Delivery Cost": "",
    "Order Value": "",
    "Inspection Status": "مقبول",
    "Inspection Note": "",
    "Inspected By": ""
  })

  useEffect(() => {
    async function loadTraders() {
      const { data } = await supabase
        .from("express_traders")
        .select('"Trader ID", "Name", "Type", "Phone 1"')
        .eq("Status", "Active")
        .order("Name")

      if (data) setTraders(data)
    }

    loadTraders()
  }, [])

  useEffect(() => {
    if (shipmentNumber && barcodeRef.current) {
      JsBarcode(barcodeRef.current, shipmentNumber, {
        format: "CODE128",
        width: 2,
        height: 70,
        displayValue: true,
        fontSize: 16,
        margin: 5
      })
    }
  }, [shipmentNumber])

  function updateField(name, value) {
    setForm(function (oldForm) {
      return {
        ...oldForm,
        [name]: value
      }
    })
  }

    function checkBeforeConfirm() {
    if (shipmentNumber) {
      alert("هيدا الطرد انستلم وانطبع، اكبس استلام جديد")
      return
    }

    if (!form["Trader ID"]) {
      alert("اختار التاجر")
      return
    }

    if (!form["Customer Name"] || !form["Customer Phone"]) {
      alert("ناقص اسم الزبون او تلفونو")
      return
    }

    if (!form["Weight Actual"]) {
      alert("لازم توزن الطرد")
      return
    }

    if (form["Inspection Status"] !== "مقبول") {
      alert("الكشف لازم يكون مقبول لتطبع اللايبل")
      return
    }

    setShowConfirm(true)
  }

    function newReceiving() {
    setForm({
      "Trader ID": "",
      "Receipt Number": "",
      "Customer Name": "",
      "Customer Phone": "",
      "Customer Address": "",
      "Area": "",
      "Note": "",
      "Items Description": "",
      "Quantity": 1,
      "Weight Declared": "",
      "Weight Actual": "",
      "Fragile": "No",
      "COD Amount": "",
      "COD Currency": "USD",
      "Delivery Cost": "",
      "Order Value": "",
      "Inspection Status": "مقبول",
      "Inspection Note": "",
      "Inspected By": ""
    })
    setShipmentNumber("")
    setWeightUnit("kg")
    setShowConfirm(false)
  }

    async function confirmAndPrint() {
    setLoading(true)

    try {
      const body = { ...form }

if (weightUnit === "g") {
  if (body["Weight Actual"]) {
    body["Weight Actual"] = Number(body["Weight Actual"]) / 1000
  }
  if (body["Weight Declared"]) {
    body["Weight Declared"] = Number(body["Weight Declared"]) / 1000
  }
}
      const res = await fetch("/api/admin/express/receiving", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
      })

      const text = await res.text()
      let data = {}

      try {
        data = JSON.parse(text)
      } catch (e) {
        alert("الـ API ما رد JSON، رد هيك: " + text.slice(0, 200))
        setLoading(false)
        return
      }

      setLoading(false)

      if (!res.ok) {
        alert(data.error || data.message || "صار في غلط")
        return
      }

      setShowConfirm(false)
      setShipmentNumber(data.shipmentNumber)

      setTimeout(function () {
        window.print()
      }, 500)
    } catch (err) {
      setLoading(false)
      alert("ما وصل للـ API: " + err.message)
    }
  }

  const selectedTrader = traders.find(function (trader) {   
    return trader["Trader ID"] === form["Trader ID"]
  })
  const codAmount = Number(form["COD Amount"] || 0)
  const codUsd = form["COD Currency"] === "USD" ? codAmount : codAmount / 90000
  const codLbp = form["COD Currency"] === "USD" ? codAmount * 90000 : codAmount

  return (
    
    <div dir="rtl" className="p-4 max-w-2xl mx-auto text-white">
      <style>{`
      input, select {
          background: white;
          color: black;
        }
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

       <h1 className="print-hide text-2xl font-black mb-4">استلام Express</h1>

      <div className="print-hide space-y-3">
        <label className="block">
          التاجر / الصفحة / الشركة *
          <select
            className="w-full border p-3 rounded"
            value={form["Trader ID"]}
            onChange={(e) => updateField("Trader ID", e.target.value)}
          >
            <option value="">اختار</option>
            {traders.map(function (trader) {
              return (
                <option key={trader["Trader ID"]} value={trader["Trader ID"]}>
                  {trader["Name"]} - {trader["Type"]}
                </option>
              )
            })}
          </select>
        </label>

        <label className="block">
          رقم الوصل الأساسي
          <input
            className="w-full border p-3 rounded"
            value={form["Receipt Number"]}
            onChange={(e) => updateField("Receipt Number", e.target.value)}
          />
        </label>

        <label className="block">
          اسم العميل *
          <input
            className="w-full border p-3 rounded"
            value={form["Customer Name"]}
            onChange={(e) => updateField("Customer Name", e.target.value)}
          />
        </label>

        <label className="block">
          هاتف العميل *
          <input
            className="w-full border p-3 rounded"
            value={form["Customer Phone"]}
            onChange={(e) => updateField("Customer Phone", e.target.value)}
          />
        </label>

        <label className="block">
          عنوان العميل
          <input
            className="w-full border p-3 rounded"
            value={form["Customer Address"]}
            onChange={(e) => updateField("Customer Address", e.target.value)}
          />
        </label>

        <label className="block">
          المنطقة 
          <input
            className="w-full border p-3 rounded"
            placeholder="مثلا الميناء"
            value={form["Area"]}
            onChange={(e) => updateField("Area", e.target.value)}
          />
        </label>

        <label className="block">
          محتوى البضاعة؟
          <input
            className="w-full border p-3 rounded"
            value={form["Items Description"]}
            onChange={(e) => updateField("Items Description", e.target.value)}
          />
        </label>

        <label className="block">
          ملاحظات من شركة الشحن
          <input
            className="w-full border p-3 rounded"
            value={form["Note"]}
            onChange={(e) => updateField("Note", e.target.value)}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            كم قطعة؟ كرتونة / كيس
            <input
              type="number"
              className="w-full border p-3 rounded"
              value={form["Quantity"]}
              onChange={(e) => updateField("Quantity", e.target.value)}
            />
          </label>

          <label className="block">
            قابل للكسر؟
            <select
              className="w-full border p-3 rounded"
              value={form["Fragile"]}
              onChange={(e) => updateField("Fragile", e.target.value)}
            >
              <option value="No">لا</option>
              <option value="Yes">ايه - Fragile</option>
            </select>
          </label>

                    <label className="block">
            KG/G
            <select
              className="w-full border p-3 rounded"
              value={weightUnit}
              onChange={(e) => setWeightUnit(e.target.value)}
            >
              <option value="kg">كيلو</option>
              <option value="g">غرام</option>
            </select>
          </label>

          <label className="block">
            الوزن المسجل
            <input
              type="number"
              className="w-full border p-3 rounded"
              value={form["Weight Declared"]}
              onChange={(e) => updateField("Weight Declared", e.target.value)}
            />
          </label>

          <label className="block">
            الوزن الفعلي ان وجد *
            <input
              type="number"
              className="w-full border p-3 rounded"
              value={form["Weight Actual"]}
              onChange={(e) => updateField("Weight Actual", e.target.value)}
            />
          </label>

          <label className="block">
            قيمة الاوردر دون توصيل
            <input
              type="number"
              className="w-full border p-3 rounded"
              value={form["Order Value"]}
              onChange={(e) => updateField("Order Value", e.target.value)}
            />
          </label>

          <label className="block">
            كلفة التوصيل
            <input
              type="number"
              className="w-full border p-3 rounded"
              value={form["Delivery Cost"]}
              onChange={(e) => updateField("Delivery Cost", e.target.value)}
            />
          </label>

          <label className="block">
            مجموع الاوردر 
            <input
              type="number"
              className="w-full border p-3 rounded"
              value={form["COD Amount"]}
              onChange={(e) => updateField("COD Amount", e.target.value)}
            />
          </label>
                    <label className="block">
            نوع العملة
            <select
              className="w-full border p-3 rounded"
              value={form["COD Currency"]}
              onChange={(e) => updateField("COD Currency", e.target.value)}
            >
              <option value="USD">دولار $</option>
              <option value="LBP">لبناني ل.ل</option>
            </select>
          </label>

          <label className="block">
            حالة الكشف *
            <select
              className="w-full border p-3 rounded"
              value={form["Inspection Status"]}
              onChange={(e) => updateField("Inspection Status", e.target.value)}
            >
              <option value="مقبول">مقبول</option>
              <option value="مرفوض">مرفوض</option>
              <option value="مشكوك فيه">مشكوك فيه</option>
            </select>
          </label>
        </div>

        <label className="block">
          ملاحظة الكشف - محتوى الكشف 
          <input
            className="w-full border p-3 rounded"
            value={form["Inspection Note"]}
            onChange={(e) => updateField("Inspection Note", e.target.value)}
          />
        </label>

        <label className="block">
          اسم المسؤول عن استلام الطرد؟
          <input
            className="w-full border p-3 rounded"
            value={form["Inspected By"]}
            onChange={(e) => updateField("Inspected By", e.target.value)}
          />
        </label>

        <button
          onClick={checkBeforeConfirm}
          className="w-full bg-black text-white p-4 rounded font-black"
        >
          مراجعة قبل الموافقة
        </button>
      </div>

      {showConfirm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white text-black p-5 rounded max-w-md w-full">
            <h2 className="text-xl font-black mb-3">استلمت صح؟</h2>

            <div className="space-y-1">
              <p>التاجر: {selectedTrader?.["Name"]}</p>
              <p>رقم الوصل: {form["Receipt Number"]}</p>
              <p>الزبون: {form["Customer Name"]} - {form["Customer Phone"]}</p>
              <p>العنوان: {form["Area"]} - {form["Customer Address"]}</p>
              <p>البضاعة: {form["Items Description"]} - {form["Quantity"]} قطعة</p>
              <p>الوزن الفعلي: {form["Weight Actual"]}</p>
              <p>الكشف: {form["Inspection Status"]}</p>
              <p>COD: {form["COD Amount"]}</p>
              <p>الملاحظة: {form["Note"]}</p>
            </div>

            <button
              disabled={loading}
              onClick={confirmAndPrint}
              className="w-full bg-green-600 text-white p-3 rounded font-black mt-4"
            >
              {loading ? "عم نستلم..." : "ايه، استلمت صح - اطبع اللايبل"}
            </button>

            <button
              onClick={() => setShowConfirm(false)}
              className="w-full border bg-white text-black p-3 rounded font-black mt-2"
            >
              لا، في غلط - ارجع صحح
            </button>
          </div>
        </div>
      )}

      {shipmentNumber && (
          <div id="label-print" className="bg-white text-black border mt-6 p-4 text-center">
                    <div className="flex items-center justify-between">
            <img
              src="/logo.png"
              alt="MD Marketplace"
              style={{ width: "55px", height: "auto" }}
            />
            <div className="text-left">
              <div className="font-black text-xl">MD Express</div>
              <div className="font-black">{form.Area}</div>
            </div>
          </div>
          <canvas ref={barcodeRef} className="mx-auto mt-2"></canvas>
          <div className="text-xs">للمراجعة يرجى التواصل على الرقم 81169919</div>

          <div className="text-right mt-3 space-y-1">
            <p>من: {selectedTrader?.["Name"]}</p>
            <p>إلى: {form["Customer Name"]}</p>
            <p>{form["Area"]} - {form["Customer Address"]}</p>
            <p dir="ltr">{form["Customer Phone"]}</p>
            <p>البضاعة: {form["Items Description"]} - {form["Quantity"]} قطعة</p>
            {form["Fragile"] === "Yes" && <p className="font-black">قابل للكسر</p>}
            {form["Note"] && <p className="text-sm">ملاحظة: {form["Note"]}</p>}
             <p className="font-black">
             المبلغ المطلوب: {codUsd.toFixed(2)}$ / {codLbp.toLocaleString()} ل.ل
               </p>
            
          </div>

          <div className="mt-4 flex justify-center">
            <QRCodeCanvas
              value={"https://www.md-marketplace.store/track/" + shipmentNumber}
              size={90}
            />
          </div>
                    <div className="text-xs">تفاصيل الطرد</div>

          <button
            onClick={newReceiving}
            className="w-full bg-black text-white p-3 rounded font-black mt-4"
          >
            استلام جديد
          </button>
        </div>
      )}
    </div>
  )
}
