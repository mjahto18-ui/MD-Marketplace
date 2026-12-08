"use client"
export const dynamic = "force-dynamic";

import { useState } from "react";
import Link from "next/link";

// ============================================
// صفحة: فيديو توضيحي
// المسار: app/video-tawdihi/page.jsx
// ============================================
// كيف تحط فيديو حقيقي؟
// - ارفع الفيديو على يوتيوب بقناة @md-marketplace
// - حطو Unlisted مش Private
// - فيك تحط الـ ID بس، او الرابط كلو، الاثنين بيشتغلوا
//   مثال ID: 4w6lAfg2rRY
//   مثال رابط: https://www.youtube.com/watch?v=4w6lAfg2rRY
// - اذا خليتو فاضي، بيبين زر Play بس، وما بيشتغل شي
// - ما فيه اي رابط مبين للزبون
// ============================================

const VIDEOS = [
  // --- للزبون ---
  { id: "login-customer", group: "customer", title: "تسجيل دخول عميل", desc: "كيف تسجل دخول كعميل خطوة بخطوة", youtubeId: "", duration: "" },
  { id: "special-order", group: "customer", title: "انشاء طلب خاص", desc: "كيف تنشئ طلب خاص من الموقع", youtubeId: "", duration: "" },
  { id: "track-order", group: "customer", title: "متابعة الطلب", desc: "كيف تتابع طلبك وين صار", youtubeId: "4w6lAfg2rRY", duration: "00:38" },
  { id: "check-balance", group: "customer", title: "تحقق الرصيد", desc: "كيف تشوف رصيدك ومحفظتك", youtubeId: "", duration: "" },
  { id: "donate", group: "customer", title: "تبرع", desc: "كيف تتبرع من داخل الموقع", youtubeId: "", duration: "" },
  { id: "pay-wallet", group: "customer", title: "دفع بالمحفظة", desc: "كيف تدفع باستعمال المحفظة", youtubeId: "", duration: "" },
  // --- للتاجر والسائق ---
  { id: "login-merchant", group: "merchant", title: "تسجيل دخول تاجر أو سائق", desc: "كيف تسجل دخول كتاجر أو سائق", youtubeId: "", duration: "" },
  { id: "add-product", group: "merchant", title: "كيف تضيف منتج", desc: "كيف يضيف التاجر منتج جديد", youtubeId: "", duration: "" },
  { id: "receive-order", group: "merchant", title: "كيف تستلم طلب", desc: "كيف يستلم السائق الطلب", youtubeId: "", duration: "" },
];

function getYoutubeId(value) {
  if (!value) return "";
  if (!value.includes("http")) return value;
  const match = value.match(/v=([^&]+)/);
  if (match) return match[1];
  const short = value.split("youtu.be/")[1];
  if (short) return short.split("?")[0];
  return value;
}

export default function VideoTawdihiPage() {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [playingId, setPlayingId] = useState(null);

  const filtered = VIDEOS.filter((v) => {
    if (filter !== "all" && v.group !== filter) return false;
    if (search && !v.title.includes(search)) return false;
    return true;
  });

  return (
    <div dir="rtl" style={{ minHeight: "100vh", background: "#f6f5f2", padding: "16px", paddingBottom: "40px" }}>
      <div style={{ maxWidth: "520px", margin: "0 auto" }}>
        {/* الرجوع */}
        <Link href="/login" style={{ color: "#666", fontSize: "14px", textDecoration: "none" }}>
          ← رجوع لتسجيل الدخول
        </Link>

        {/* العنوان */}
        <h1 style={{ fontSize: "28px", margin: "12px 0 4px" }}>فيديو توضيحي</h1>
        <p style={{ color: "#666", margin: "0 0 16px" }}>توضيح استعمال الموقع خطوة بخطوة</p>

        {/* البحث */}
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث عن فيديو..."
          style={{ width: "100%", padding: "12px", borderRadius: "12px", border: "1px solid #ddd", marginBottom: "12px", boxSizing: "border-box" }}
        />

        {/* الفلاتر */}
        <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
          <button onClick={() => setFilter("all")} style={filterBtn(filter === "all")}>الكل</button>
          <button onClick={() => setFilter("customer")} style={filterBtn(filter === "customer")}>للعملاء</button>
          <button onClick={() => setFilter("merchant")} style={filterBtn(filter === "merchant")}>للمتاجر والسائق</button>
        </div>

        {/* الفيديوهات */}
        {filtered.map((v) => (
          <div key={v.id} style={{ background: "#fff", borderRadius: "16px", padding: "12px", marginBottom: "12px" }}>
            {/* منطقة الفيديو */}
            <div
              onClick={() => { if (v.youtubeId) setPlayingId(v.id); }}
              style={{ position: "relative", background: "#111", borderRadius: "12px", aspectRatio: "16/9", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", overflow: "hidden" }}
            >
              {playingId === v.id && v.youtubeId ? (
                <iframe
                  width="100%"
                  height="100%"
                  src={"https://www.youtube.com/embed/" + getYoutubeId(v.youtubeId) + "?autoplay=1&rel=0"}
                  title={v.title}
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
                />
              ) : (
                <>
                  <div style={{ width: "64px", height: "64px", borderRadius: "50%", background: "#C9A227", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "28px", color: "#fff" }}>▶</div>
                  {v.duration && (
                    <span style={{ position: "absolute", bottom: "10px", left: "10px", background: "rgba(0,0,0,0.7)", color: "#fff", fontSize: "12px", padding: "4px 8px", borderRadius: "8px" }}>{v.duration}</span>
                  )}
                  {!v.youtubeId && (
                    <span style={{ position: "absolute", top: "10px", right: "10px", background: "rgba(255,255,255,0.9)", fontSize: "12px", padding: "4px 8px", borderRadius: "8px" }}>قريباً</span>
                  )}
                </>
              )}
            </div>

            <h3 style={{ margin: "12px 0 4px", fontSize: "18px" }}>{v.title}</h3>
            <p style={{ margin: 0, color: "#666", fontSize: "14px" }}>{v.desc}</p>
          </div>
        ))}

        <p style={{ textAlign: "center", color: "#999", fontSize: "13px", marginTop: "20px" }}>
          فريق عمل MD-Marketplace دائما حدك
        </p>
      </div>
    </div>
  );
}

function filterBtn(active) {
  return {
    padding: "8px 16px",
    borderRadius: "20px",
    border: "none",
    cursor: "pointer",
    background: active ? "#111" : "#fff",
    color: active ? "#fff" : "#333",
    fontSize: "14px",
  };
}
