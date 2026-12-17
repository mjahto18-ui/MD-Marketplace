"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

export default function TrackPage() {
  const [shipmentNumber, setShipmentNumber] = useState("")
  const router = useRouter()

  function search() {
    const number = shipmentNumber.trim()
    if (!number) {
      alert("أدخل رقم الشحنة")
      return
    }
    router.push("/track/" + number)
  }

  return (
    <div dir="rtl" className="p-4 max-w-md mx-auto">
      <h1 className="text-2xl font-black mb-4">تتبع الطرد</h1>

      <input
        className="w-full border p-3 rounded bg-white text-black"
        placeholder="مثلا MD-123456789"
        value={shipmentNumber}
        onChange={(e) => setShipmentNumber(e.target.value)}
      />

      <button
        onClick={search}
        className="w-full bg-black text-white p-4 rounded font-black mt-3"
      >
        تتبع
      </button>
    </div>
  )
}
