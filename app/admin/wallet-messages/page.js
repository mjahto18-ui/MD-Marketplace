"use client";
import { useState } from "react";

export default function WalletMessagesPage() {
  const [title, setTitle] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [customerID, setCustomerID] = useState("");
  const [mode, setMode] = useState("one"); // one = زبون واحد - all = الكل
  const [status, setStatus] = useState("");

  async function send() {
    if (!title || !bodyText) return setStatus("حط عنوان + رسالة");
    if (mode === "one" && !customerID) return setStatus("حط Customer ID - او اختار الكل");
    setStatus("عم بيبعت...");

    const res = await fetch("/api/wallet/broadcast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messageTitle: title,
        messageBody: bodyText,
        customerID: mode === "one" ? customerID : "",
      }),
    });
    const j = await res.json().catch(() => ({}));
    if (j.success) setStatus(`تم - بعتنا لـ ${j.sent} من ${j.total} - فشل ${j.failed}`);
    else setStatus("فشل - " + (j.error || ""));
  }

  return (
    <div style={{ padding: 20, maxWidth: 600 }}>
      <h1>اعلان Wallet</h1>

      <label>العنوان</label>
      <input value={title} onChange={e => setTitle(e.target.value)} placeholder="مثلا: عرض الدنون" style={{ display: "block", width: "100%", padding: 10, marginBottom: 10 }} />

      <label>الرسالة</label>
      <textarea value={bodyText} onChange={e => setBodyText(e.target.value)} placeholder="مثلا: خصم 20% اليوم بس" style={{ display: "block", width: "100%", padding: 10, marginBottom: 10 }} />

      <label>
        <input type="radio" checked={mode === "one"} onChange={() => setMode("one")} /> زبون واحد
      </label>
      <label style={{ marginLeft: 20 }}>
        <input type="radio" checked={mode === "all"} onChange={() => setMode("all")} /> الكل
      </label>

      {mode === "one" && (
        <input value={customerID} onChange={e => setCustomerID(e.target.value)} placeholder="Customer ID - مثلا CUST-1795455113695" style={{ display: "block", width: "100%", padding: 10, marginTop: 10 }} />
      )}

      <button onClick={send} style={{ marginTop: 15, padding: "10px 20px" }}>ابعت</button>
      <p>{status}</p>
    </div>
  );
}
