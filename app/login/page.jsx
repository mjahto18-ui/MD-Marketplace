"use client";
import { useState, useEffect } from "react";
import Image from "next/image";
import {
    User, Lock, Phone, MapPin, Home, Mail, ShoppingCart, Package, LogIn, UserPlus, Eye, MessageCircle, ChevronRight, Shield, Zap, BadgeCheck, MapPinned, X, Info, BookOpen,
} from "lucide-react";

export default function LoginPage() {
  const [view, setView] = useState("main");
  const [form, setForm] = useState({ name: "", phone: "", area: "", address: "", email: "", pin: "" });
  const [areas, setAreas] = useState([]);
  const [useCustomArea, setUseCustomArea] = useState(false);
  const [location, setLocation] = useState({ lat: null, lng: null });
  const [showLocationPopup, setShowLocationPopup] = useState(false);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    async function fetchAreas() {
      const res = await fetch("/api/areas");
      const data = await res.json();
      setAreas(data.areas || []);
    }
    fetchAreas();
  }, []);

  useEffect(() => {
    const checkExistingSession = async () => {
      try {
        const res = await fetch("/api/me", { credentials: "include", cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data.user) { window.location.replace("/shop"); return; }
        }
      } catch {}
      setCheckingSession(false);
    };
    checkExistingSession();
  }, []);

  const handleChange = (e) => setForm({...form, [e.target.name]: e.target.value});

  const getLocationAndRegister = () => {
    setShowLocationPopup(false);
    setLoading(true);
    setMsg("");
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const currentLocation = { lat: position.coords.latitude, lng: position.coords.longitude };
          setLocation(currentLocation);
          await submitRegistration(currentLocation);
        },
        () => { setMsg("يلزم السماح باستخدام موقعك الحالي لإكمال التسجيل"); setLoading(false); }
      );
    } else { setMsg("المتصفح لا يدعم تحديد الموقع"); setLoading(false); }
  };

  const submitRegistration = async (currentLocation) => {
    try {
      const deviceInfo = { deviceType: /Mobile|Android|iP(hone|od)|IEMobile/.test(navigator.userAgent)? "Mobile" : "Desktop", deviceName: navigator.platform, browser: navigator.userAgent };
      const ipRes = await fetch("https://api.ipify.org?format=json").then((r) => r.json());
      const res = await fetch("/api/register", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({...form, registrationLatitude: currentLocation.lat, registrationLongitude: currentLocation.lng, currentLatitude: currentLocation.lat, currentLongitude: currentLocation.lng,...deviceInfo, ipAddress: ipRes.ip, status: "Pending", freeDeliveryRemaining: 5, joinDate: new Date().toISOString() }),
      });
      const data = await res.json();
      setMsg(data.message);
      if (data.success) setTimeout(() => setView("main"), 2000);
    } catch { setMsg("حصل خطأ في الاتصال"); }
    setLoading(false);
  };

  const handleRegisterClick = (e) => {
    e.preventDefault(); setMsg("");
    if (!form.name ||!form.phone ||!form.area ||!form.address ||!form.pin) { setMsg("يرجى تعبئة جميع الحقول المطلوبة"); return; }
    setShowLocationPopup(true);
  };

  const handleLogin = async (e) => {
    e.preventDefault(); setLoading(true); setMsg("");
    try {
      document.cookie = "md_guest=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT; SameSite=Lax";
      const res = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ phone: form.phone, pin: form.pin }) });
      const data = await res.json();
      if (data.message) setMsg(data.message);
      if (data.success) {
        if (typeof window!== "undefined" && window.OneSignal) {
          try {
            await window.OneSignal.login(data.user.phone);
            let subId = null;
            for (let i = 0; i < 10; i++) { subId = await window.OneSignal.User.PushSubscription.id; if (subId) break; await new Promise((r) => setTimeout(r, 500)); }
            if (subId) await fetch("/api/save-subscription", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: data.user.userId, subscriptionId: subId }) });
          } catch (e) {}
        }
        window.location.replace("/shop");
      }
    } catch (err) { setMsg("حصل خطأ في الاتصال"); }
    setLoading(false);
  };

  const handleGuest = async () => { setLoading(true); await fetch("/api/guest", { method: "POST", credentials: "include" }); window.location.replace("/shop"); };
  const handleWhatsApp = () => { window.open("https://wa.me/96181169919", "_blank"); };
  const handleAbout = () => { window.location.href = "/about"; };

  if (checkingSession) return (<div className="min-h-screen gradient-bg flex items-center justify-center"><div className="text-white text-xl">جاري التحميل...</div></div>);

  if (view === "main") {
    return (
      <div className="min-h-screen gradient-bg flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="flex justify-center mb-6">
              <div className="bg-white p-3 rounded-[32px] shadow-[0_0_40px_rgba(168,85,247,0.6)]">
                <Image src="/icon.png" alt="MD Marketplace" width={115} height={115} />
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <button onClick={() => setView("login")} className="w-full glass rounded-3xl p-5 flex items-center justify-between hover:bg-white/10 transition-all group">
              <div className="flex items-center gap-4"><div className="w-14 h-14 bg-gradient-to-br from-purple-600 to-purple-800 rounded-2xl flex items-center justify-center"><LogIn className="w-7 h-7 text-white" /></div><div className="text-right"><div className="text-white font-bold text-lg">دخول</div><div className="text-purple-200 text-sm">لديك حساب بالفعل؟ سجل الدخول</div></div></div><ChevronRight className="w-6 h-6 text-white/50 group-hover:text-white transition-all" />
            </button>
            <button onClick={() => setView("register")} className="w-full glass rounded-3xl p-5 flex items-center justify-between hover:bg-white/10 transition-all group">
              <div className="flex items-center gap-4"><div className="w-14 h-14 bg-gradient-to-br from-pink-600 to-pink-800 rounded-2xl flex items-center justify-center"><UserPlus className="w-7 h-7 text-white" /></div><div className="text-right"><div className="text-white font-bold text-lg">تسجيل جديد</div><div className="text-purple-200 text-sm">انضم إلينا وابدأ رحلتك</div></div></div><ChevronRight className="w-6 h-6 text-white/50 group-hover:text-white transition-all" />
            </button>
            <button onClick={handleGuest} disabled={loading} className="w-full glass rounded-3xl p-5 flex items-center justify-between hover:bg-white/10 transition-all group disabled:opacity-50">
              <div className="flex items-center gap-4"><div className="w-14 h-14 bg-gradient-to-br from-blue-600 to-blue-800 rounded-2xl flex items-center justify-center"><Eye className="w-7 h-7 text-white" /></div><div className="text-right"><div className="text-white font-bold text-lg">دخول كزائر</div><div className="text-purple-200 text-sm">تصفح المتاجر والمنتجات بدون تسجيل</div></div></div><ChevronRight className="w-6 h-6 text-white/50 group-hover:text-white transition-all" />
            </button>
               <button onClick={() => { window.location.href = "/track"; }} className="w-full glass rounded-3xl p-5 flex items-center justify-between hover:bg-white/10 transition-all group border border-yellow-400/40">
              <div className="flex items-center gap-4"><div className="w-14 h-14 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-2xl flex items-center justify-center"><Package className="w-7 h-7 text-black" /></div><div className="text-right"><div className="text-white font-bold text-lg">تتبع شحنتك</div><div className="text-purple-200 text-sm">MD Express - بلا تسجيل دخول</div></div></div><ChevronRight className="w-6 h-6 text-white/50 group-hover:text-white transition-all" />
            </button>
              <div className="grid grid-cols-2 gap-4">
              <button onClick={handleAbout} className="glass rounded-3xl p-4 flex flex-col items-center justify-center gap-2 hover:bg-white/10 transition-all">
                <div className="w-11 h-11 bg-gradient-to-br from-[#6A11CB] to-[#FF4E9A] rounded-2xl flex items-center justify-center"><Info className="w-6 h-6 text-white" /></div>
                <div className="text-center">
                  <div className="text-white font-bold text-base">من نحن</div>
                  <div className="text-purple-200 text-sm">تعرف علينا</div>
                </div>
              </button>
              <button onClick={() => { window.location.href = "/our-story"; }} className="glass rounded-3xl p-4 flex flex-col items-center justify-center gap-2 hover:bg-white/10 transition-all">
                <div className="w-11 h-11 bg-gradient-to-br from-[#FF4E9A] to-[#6A11CB] rounded-2xl flex items-center justify-center"><BookOpen className="w-6 h-6 text-white" /></div>
                <div className="text-center">
                  <div className="text-white font-bold text-base">قصة التأسيس</div>
                  <div className="text-purple-200 text-sm">لماذا بُني النادي</div>
                </div>
              </button>
            </div>
            <button onClick={handleWhatsApp} className="w-full glass rounded-3xl p-5 flex items-center justify-between hover:bg-white/10 transition-all group">
              <div className="flex items-center gap-4"><div className="w-14 h-14 bg-gradient-to-br from-green-600 to-green-800 rounded-2xl flex items-center justify-center"><MessageCircle className="w-7 h-7 text-white" /></div><div className="text-right"><div className="text-white font-bold text-lg">راسلنا</div><div className="text-purple-200 text-sm">تواصل معنا لأي استفسار أو مساعدة</div></div></div><ChevronRight className="w-6 h-6 text-white/50 group-hover:text-white transition-all" />
            </button>
            <button onClick={() => { window.location.href = "/video-tawdihi"; }} className="w-full glass rounded-3xl p-5 flex items-center justify-center gap-2 text-white font-semibold hover:bg-white/10 transition-all">
             <span className="w-9 h-9 bg-[#C9A227] rounded-full flex items-center justify-center text-lg">▶</span>
              شاهد فيديو توضيحي
            </button>
          </div>
          <div className="flex items-center justify-center gap-6 mt-8 text-purple-200 text-sm">
            <div className="flex items-center gap-1"><Shield className="w-4 h-4" /><span>تسوق آمن</span></div>
            <div className="flex items-center gap-1"><BadgeCheck className="w-4 h-4" /><span>موثوق</span></div>
            <div className="flex items-center gap-1"><Zap className="w-4 h-4" /><span>سريع</span></div>
          </div>
        </div>
      </div>
    );
  }

  if (view === "login") {
    return (
      <div className="min-h-screen gradient-bg flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <button onClick={() => setView("main")} className="text-white/70 hover:text-white mb-4 flex items-center gap-2"><ChevronRight className="w-5 h-5 rotate-180" />رجوع</button>
          <div className="glass rounded-3xl overflow-hidden">
            <div className="p-6 text-center border-b border-white/10">
              <div className="flex justify-center mb-3"><div className="bg-white p-2.5 rounded-[20px] shadow-lg"><Image src="/icon.png" alt="logo" width={60} height={60} /></div></div>
              <h2 className="text-2xl font-bold text-white flex items-center justify-center gap-2">دخول <Lock className="w-5 h-5 text-pink-400" /></h2>
              <p className="text-purple-200 text-sm mt-1">سجل دخولك للوصول إلى حسابك</p>
            </div>
            <form onSubmit={handleLogin} className="p-6 space-y-4">
              <div><label className="text-purple-200 text-sm mb-2 block">رقم الهاتف</label><div className="relative"><Phone className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-300" /><input name="phone" type="tel" value={form.phone} onChange={handleChange} placeholder="مثال: 71 123 456" className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pr-12 pl-4 text-white placeholder-purple-300/50 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent" required /></div></div>
              <div><label className="text-purple-200 text-sm mb-2 block">رمز الدخول (PIN)</label><div className="relative"><Lock className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-300" /><input name="pin" type="password" value={form.pin} onChange={handleChange} placeholder="أدخل رمز الدخول الخاص بك" className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pr-12 pl-4 text-white placeholder-purple-300/50 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent" required /></div></div>
              <button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-pink-500 to-purple-600 text-white font-bold py-4 rounded-2xl hover:shadow-lg hover:shadow-purple-500/50 transition-all disabled:opacity-50">{loading? "جاري الدخول..." : "تسجيل الدخول"}</button>

{/* هل تواجه صعوبة؟ */}
<div className="text-center pt-1">
  <p className="text-purple-200 text-sm mb-2">هل تواجه صعوبة؟</p>
  <button type="button" onClick={handleWhatsApp} className="w-full bg-[#25D366]/15 border border-[#25D366]/30 text-white font-semibold py-3 rounded-2xl flex items-center justify-center gap-2 hover:bg-[#25D366]/25 transition-all">
    <MessageCircle className="w-5 h-5 text-[#25D366]" />
    راسلنا على واتساب
  </button>
</div>

              {msg && (<div className={`text-center p-3 rounded-xl text-sm ${msg.includes("نجاح")? "bg-green-500/20 text-green-200" : "bg-red-500/20 text-red-200"}`}>{msg}</div>)}
              <div className="text-center text-purple-200 text-sm pt-2">أو</div>
              <button type="button" onClick={() => setView("register")} className="w-full text-pink-400 hover:text-pink-300 font-semibold">ليس لديك حساب؟ تسجيل جديد</button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (view === "register") {
    return (
      <div className="min-h-screen gradient-bg flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <button onClick={() => setView("main")} className="text-white/70 hover:text-white mb-4 flex items-center gap-2"><ChevronRight className="w-5 h-5 rotate-180" />رجوع</button>
          <div className="glass rounded-3xl overflow-hidden">
            <div className="p-6 text-center border-b border-white/10">
              <div className="flex justify-center mb-3"><div className="bg-white p-2.5 rounded-[20px] shadow-lg"><Image src="/icon.png" alt="logo" width={60} height={60} /></div></div>
              <h2 className="text-2xl font-bold text-white flex items-center justify-center gap-2">تسجيل جديد <UserPlus className="w-5 h-5 text-pink-400" /></h2>
              <p className="text-purple-200 text-sm mt-1">أنشئ حسابك وابدأ رحلتك معنا</p>
            </div>
            <form onSubmit={handleRegisterClick} className="p-6 space-y-4">
              <div><label className="text-purple-200 text-sm mb-2 block">الاسم الكامل</label><div className="relative"><User className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-300" /><input name="name" value={form.name} onChange={handleChange} placeholder="أدخل اسمك الكامل" className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pr-12 pl-4 text-white placeholder-purple-300/50 focus:outline-none focus:ring-2 focus:ring-purple-500" required /></div></div>
              <div><label className="text-purple-200 text-sm mb-2 block">رقم الهاتف</label><div className="relative"><Phone className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-300" /><input name="phone" type="tel" value={form.phone} onChange={handleChange} placeholder="مثال: 71 123 456" className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pr-12 pl-4 text-white placeholder-purple-300/50 focus:outline-none focus:ring-2 focus:ring-purple-500" required /></div></div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-purple-200 text-sm mb-2 block">المنطقة</label>
                  {!useCustomArea? (
                    <div className="relative">
                      <select className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pr-4 pl-4 text-white focus:outline-none focus:ring-2 focus:ring-purple-500" value={form.area} onChange={(e) => { if (e.target.value === "custom") { setUseCustomArea(true); setForm({...form, area: "" }); } else { setForm({...form, area: e.target.value }); } }} required>
                        <option value="">اختر منطقتك</option>
                        {areas.map((a) => (<option key={a.id} value={a.id}>{a.name}</option>))}
                        <option value="custom">أدخل منطقتك يدويًا</option>
                      </select>
                    </div>
                  ) : (
                    <input type="text" placeholder="اكتب منطقتك" className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-4 text-white focus:outline-none focus:ring-2 focus:ring-purple-500" value={form.area} onChange={(e) => setForm({...form, area: e.target.value })} required />
                  )}
                </div>
                <div>
                  <label className="text-purple-200 text-sm mb-2 block">العنوان</label>
                  <div className="relative">
                    <Home className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-300" />
                    <input name="address" value={form.address} onChange={handleChange} placeholder="عنوانك" className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pr-12 pl-4 text-white placeholder-purple-300/50 focus:outline-none focus:ring-2 focus:ring-purple-500" required />
                  </div>
                </div>
              </div>

              <div><label className="text-purple-200 text-sm mb-2 block">البريد الإلكتروني (اختياري)</label><div className="relative"><Mail className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-300" /><input name="email" type="email" value={form.email} onChange={handleChange} placeholder="example@email.com" className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pr-12 pl-4 text-white placeholder-purple-300/50 focus:outline-none focus:ring-2 focus:ring-purple-500" /></div></div>
              <div><label className="text-purple-200 text-sm mb-2 block">رمز الدخول (PIN)</label><div className="relative"><Lock className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-purple-300" /><input name="pin" type="password" value={form.pin} onChange={handleChange} placeholder="من 4 ارقام" className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pr-12 pl-4 text-white placeholder-purple-300/50 focus:outline-none focus:ring-2 focus:ring-purple-500" required /></div></div>
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
                <div className="flex items-center gap-2 text-pink-400 text-sm mb-2"><MapPinned className="w-4 h-4" /><span>الموقع الجغرافي</span></div>
                <p className="text-purple-200 text-xs">سيتم طلب موقعك عند الضغط على "إرسال طلب الانضمام" لتأكيد عنوانك</p>
              </div>
              <button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-pink-500 to-purple-600 text-white font-bold py-4 rounded-2xl hover:shadow-lg hover:shadow-purple-500/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed">{loading? "جاري الإرسال..." : "إرسال طلب الانضمام"}</button>

{/* هل تواجه صعوبة؟ */}
<div className="text-center pt-1">
  <p className="text-purple-200 text-sm mb-2">هل تواجه صعوبة؟</p>
  <button type="button" onClick={handleWhatsApp} className="w-full bg-[#25D366]/15 border border-[#25D366]/30 text-white font-semibold py-3 rounded-2xl flex items-center justify-center gap-2 hover:bg-[#25D366]/25 transition-all">
    <MessageCircle className="w-5 h-5 text-[#25D366]" />
    راسلنا على واتساب
  </button>
</div>

{msg && (<div className={`text-center p-3 rounded-xl text-sm ${msg.includes("نجاح")? "bg-green-500/20 text-green-200" : "bg-red-500/20 text-red-200"}`}>{msg}</div>)}
              <p className="text-center text-purple-300 text-xs">سيتم مراجعة طلبك خلال وقت قصير</p>
            </form>
          </div>
        </div>
        {showLocationPopup && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="glass rounded-3xl p-6 max-w-sm w-full">
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 bg-gradient-to-br from-pink-500 to-purple-600 rounded-2xl flex items-center justify-center"><MapPinned className="w-6 h-6 text-white" /></div>
                <button onClick={() => { setShowLocationPopup(false); setLoading(false); }} className="text-white/50 hover:text-white"><X className="w-5 h-5" /></button>
              </div>
              <h3 className="text-white font-bold text-lg mb-2">تأكيد موقعك الحالي</h3>
              <p className="text-purple-200 text-sm mb-6">لإكمال التسجيل، يرجى السماح باستخدام موقعك الحالي.</p>
              <div className="flex gap-3">
                <button onClick={() => { setShowLocationPopup(false); setLoading(false); }} className="flex-1 bg-white/10 text-white font-semibold py-3 rounded-xl hover:bg-white/20 transition-all">إلغاء</button>
                <button onClick={getLocationAndRegister} className="flex-1 bg-gradient-to-r from-pink-500 to-purple-600 text-white font-semibold py-3 rounded-xl hover:shadow-lg transition-all">موافق</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
}
