"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"

export default function TrackPage() {
  const [shipmentNumber, setShipmentNumber] = useState("")
  const router = useRouter()

  function search() {
    const number = shipmentNumber.trim()
    if (!number) {
      alert("أدخل رقم الطرد")
      return
    }
    router.push("/track/" + number)
  }

  return (
    <div dir="rtl" className="min-h-screen bg-neutral-100 p-4">
      <div className="max-w-md mx-auto bg-white rounded-3xl shadow-lg overflow-hidden">
        <div className="bg-black text-white p-5 flex items-center justify-between">
          <div>
            <div className="font-black text-xl">MD Express</div>
            <div className="text-sm text-neutral-300">تتبع طردك</div>
          </div>
          <img src="/logo.png" alt="MD Marketplace" style={{ width: "52px", height: "auto" }} />
        </div>

        <div className="p-5">
          <div className="text-center py-3">
            <div className="font-black text-2xl">وين صار طردك؟</div>
            <div className="text-sm text-neutral-500 mt-1">
              ادخل رقم الطرد الذي وصلك على الهاتف
            </div>
          </div>

          <input
            className="w-full border-2 border-neutral-200 p-4 rounded-2xl bg-white text-black text-center font-black text-lg mt-3"
            placeholder="مثال MD-123456789"
            value={shipmentNumber}
            onChange={(e) => setShipmentNumber(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") search()
            }}
          />

          <button
            onClick={search}
            className="w-full bg-black text-white p-4 rounded-2xl font-black text-lg mt-3"
          >
            تتبع الطرد
          </button>

          <a
            href="https://wa.me/96181169919"
            target="_blank"
            className="block w-full bg-green-600 text-white p-4 rounded-2xl font-black text-center mt-3"
          >
            للإستعلام واتساب 81169919
          </a>

          <Link
            href="/shop"
            className="block w-full border-2 border-neutral-200 text-black p-4 rounded-2xl font-black text-center mt-3"
          >
            رجوع للشوب
          </Link>
        </div>
      </div>
    </div>
  )
}
