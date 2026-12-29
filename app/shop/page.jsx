"use client"
export const dynamic = "force-dynamic";
import { useEffect, useState } from "react";
import { ShoppingCart, User, LogOut, Store, Package, Sparkles, Crown, Lock, Car } from "lucide-react";
import Link from "next/link";
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { checkTowerOnOpen } from "@/lib/geofence-on-open.js";
//import { startBackgroundGeofence } from "@/lib/geofence-background.js";

function CartBell() {
  const [hasItems, setHasItems] = useState(false);
  useEffect(() => {
    async function checkCart() {
      try {
        const res = await fetch('/api/cart', { credentials: 'include' });
        const data = await res.json();
        if (data.success && data.cart && data.cart.length > 0) setHasItems(true);
      } catch (e) {}
    }
    checkCart();
  }, []);
  if (!hasItems) return null;
  return (
    <div style={{ position: 'absolute', top: -4, right: -4, background: 'yellow', width: 16, height: 16, borderRadius: '50%', border: '2px solid white', animation: 'shake 0.5s infinite' }}>
      <style>{`@keyframes shake {0%{transform:translate(0,0)}25%{transform:translate(2px,-2px)}50%{transform:translate(-2px,2px)}75%{transform:translate(2px,2px)}100%{transform:translate(0,0)}}`}</style>
    </div>
  );
}

function CartIcon({ user }) {
  const router = useRouter();
  if (!user) return null;
  return (
    <button onClick={() => router.push('/cart')} className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center hover:bg-white/20 relative active:scale-95 transition">
      <ShoppingCart className="w-5 h-5 text-white" />
      <CartBell />
    </button>
  );
}

function LockBadge(){
  return (
    <div className="absolute top-2 right-2 w-6 h-6 bg-black/60 rounded-full flex items-center justify-center border border-white/20">
      <Lock className="w-3 h-3 text-white" />
    </div>
  )
}

export default function ShopPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState([]);
  const [tierData, setTierData] = useState(null);
  const [kingsData, setKingsData] = useState(null);
  const [showKings, setShowKings] = useState(false);
  const [trackCode, setTrackCode] = useState("");

  // هون الصح - برا الـ JSX
  const FALLBACK = '96181169919';
  const handleFastDelivery = () => {
  const cleanPhone = (p) => String(p).replace(/\D/g,'');
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  
  // افتح blank بس للابتوب
  const win = isMobile ? null : window.open('about:blank', '_blank');

  const openWhatsApp = (phone, name, center) => {
  const clean = cleanPhone(phone || FALLBACK);
  const msg = center ? `مرحبا ${name || ''}، بدي استفسر عن طلبي ${center}` : "مرحبا، ممكن استفسار";
  const text = encodeURIComponent(msg);
  
  if (isMobile) {
    // تلفون - افتح التطبيق مباشرة
    window.location.href = `https://wa.me/${clean}?text=${text}`;
  } else {
    // لابتوب - افتح wa.me
    const waMe = `https://wa.me/${clean}?text=${text}`;
    if (win && !win.closed) {
      win.location.href = waMe;
    } else {
      window.open(waMe, '_blank');
    }
  }
};
  if (!navigator.geolocation) {
    openWhatsApp(FALLBACK, '', '');
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        const res = await fetch('/api/manager-by-location', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        });
        const data = await res.json();
        if (data.found && data.manager_phone) {
          openWhatsApp(data.manager_phone, data.manager_name, data.center);
        } else {
          openWhatsApp(FALLBACK, '', '');
        }
      } catch {
        openWhatsApp(FALLBACK, '', '');
      }
    },
    () => openWhatsApp(FALLBACK, '', ''),
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
  );
};
  useEffect(() => {
    if (showKings) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
      document.documentElement.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
      document.documentElement.style.overflow = 'unset';
    };
  }, [showKings]);

  useEffect(() => {
    fetch('/api/me', { credentials: 'include', cache: 'no-store' }).then(async (res) => {
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
                    // Geofence - بس يفتح الشوب على المتصفح - من دون كبسة
          try {
  const uid = data.user.id || data.user["User ID"] || data.user.userId || data.user.customerId;
  const lastTowerId = localStorage.getItem("lastTowerId") || "";
  if (uid) checkTowerOnOpen(uid, lastTowerId);
 
   
     // باكروند - للتطبيق - فحص كل 15 دقيقة حتى وهو مسكر
    try {
      if (window.Capacitor && uid) {
        // اذن الموقع العادي اول شي
        try { await window.Capacitor.Plugins.Geolocation.requestPermissions(); } catch (e) {}
        await window.Capacitor.Plugins.MDGeofence.start({ customerId: String(uid) });
      }
    } catch (e) {}
            
    // OneSignal - نيتف - للتطبيق - يسجل التلفون - على نفس App ID
  try {
    if (window.Capacitor) {
      const OS = window.plugins?.OneSignal;
      if (OS) {
        OS.initialize("8736bcd3-452e-4b06-a3c1-0363071f1254");
        OS.Notifications.requestPermission(true);
        // ربط التلفون - باليوزر - مشان الجيوفنس - يعرف لمين يبعت
        try { OS.login(String(uid)); } catch (e) {}

        // حفظ اشتراك التطبيق بنفس العمود - آخر جهاز مفتوح بياخد الإشعار
        (async () => {
          try {
            let subId = null;
            for (let i = 0; i < 10; i++) {
              subId = OS.User.pushSubscription.id;
              if (subId) break;
              await new Promise((r) => setTimeout(r, 500));
            }
            if (subId && data.user.customerId) {
              await fetch("/api/save-subscription", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  customerId: data.user.customerId,
                  subscriptionId: subId
                })
              });
            }
          } catch (e) {}
        })();
      }
    }
  } catch (e) {}
} catch (e) {}
          fetch(`/api/my-balance?customerID=${data.user.customerId}`, { credentials: 'include' })
    .then(r=>r.json()).then(b=>{
            fetch('/api/loyalty-tiers').then(r=>r.json()).then(tData=>{
              const tiersList = tData.tiers || [];
              if(tiersList.length){
                let current = tiersList[0];
                for(let t of tiersList) if((b.points||0) >= t.min_points) current = t;
                let fill = current.min_spent && current.min_spent>0? (b.total_spent||0)/current.min_spent : 1;
                if(fill>1) fill=1; if(fill<0) fill=0;
                let disc = Number(current.base_discount)*fill;
                setTierData({
                  current,
                  fill_percent: Math.round(fill*100),
                  actual_discount: Number(disc.toFixed(2))
                });
              }
            });
          });
        }
      }
    }).finally(() => setLoading(false));
    fetch('/api/categories', { cache: 'no-store' }).then(r => r.json()).then((catData) => {
      setCategories(catData.categories || []);
    });
    fetch('/api/leaderboard', { cache: 'no-store' }).then(r=>r.json()).then(setKingsData);
  }, []);

    const handleLogout = async () => {
    try {
      if (window.Capacitor) await window.Capacitor.Plugins.MDGeofence.stop();
    } catch (e) {}
    await fetch('/api/logout', { method: 'POST', credentials: 'include' });
    document.cookie = 'session=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT; SameSite=Lax';
    document.cookie = 'acceptedTerms=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT; SameSite=Lax';
    router.push('/login');
    router.refresh();
  };

    const goTrack = () => {
    const text = String(trackCode || "").trim().toUpperCase();
    const md = text.match(/MD-\d+/);
    const digits = text.replace(/\D/g, "");
    const code = md ? md[0] : (digits ? "MD-" + digits : "");
    if (!code) return;
    router.push("/track/" + code);
  };


  if (loading) return (<div className="min-h-screen gradient-bg flex items-center justify-center"><div className="text-white text-xl">جاري التحميل...</div></div>);

  return (
    <div className="min-h-screen gradient-bg">
      <div className="glass border-b border-white/10 p-4">
        <div className="max-w-6xl mx-auto flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center">
                <ShoppingCart className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-white font-bold">MD Marketplace</h1>
                <p className="text-purple-200 text-xs">{user? `أهلاً ${user.name}` : 'تصفح كزائر'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <CartIcon user={user} />
              {user? (
                <>
                  <button onClick={() => router.push('/dashboard')} className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center hover:bg-white/20 active:scale-95 transition"><User className="w-5 h-5 text-white" /></button>
                  <button onClick={handleLogout} className="bg-red-500/20 border border-red-500/30 px-3 py-2 rounded-xl flex items-center gap-2 hover:bg-red-500/30 transition active:scale-95"><LogOut className="w-4 h-4 text-red-300" /><span className="text-red-300 text-sm font-bold hidden sm:block">خروج</span></button>
                </>
              ) : (
                <button onClick={() => router.push('/login')} className="bg-gradient-to-r from-blue-500 to-purple-600 px-4 py-2 rounded-xl text-white text-sm font-semibold active:scale-95 transition">تسجيل دخول</button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
          <Link href="/stores" className="glass rounded-2xl p-4 text-center hover:bg-white/10 transition-all border border-purple-500/30 active:scale-95 relative">
            <Store className="w-7 h-7 text-purple-400 mx-auto mb-2" />
            <h3 className="text-white font-bold text-sm">جميع المتاجر</h3>
          </Link>

          {user? (
            <Link href="/products" className="glass rounded-2xl p-4 text-center hover:bg-white/10 transition-all border border-pink-500/30 active:scale-95 relative">
              <Package className="w-7 h-7 text-pink-400 mx-auto mb-2" />
              <h3 className="text-white font-bold text-sm">جميع المنتجات</h3>
            </Link>
          ) : (
            <button onClick={() => router.push('/login')} className="glass rounded-2xl p-4 text-center hover:bg-white/10 transition-all border border-white/10 active:scale-95 relative">
              <LockBadge />
              <Package className="w-7 h-7 text-pink-400 mx-auto mb-2" />
              <h3 className="text-white font-bold text-sm">جميع المنتجات</h3>
            </button>
          )}

          {user? (
  <button 
    type="button"
    onClick={handleFastDelivery} 
    className="glass rounded-2xl p-3 text-center hover:bg-white/10 transition-all border border-yellow-500/30 active:scale-95 relative select-none touch-manipulation"
    style={{ touchAction: 'manipulation' }}
  >
    <Sparkles className="w-6 h-6 text-yellow-400 mx-auto mb-1" />
    <h3 className="text-white font-bold text-xs">لأي استعلام</h3>
    <p className="text-white/60 text-">تواصل مع مسؤول المنطقة</p>
  </button>
          ) : (
            <button onClick={() => router.push('/login')} className="glass rounded-2xl p-3 text-center border border-yellow-500/30 active:scale-95 relative">
              <LockBadge />
              <Sparkles className="w-6 h-6 text-yellow-400 mx-auto mb-1" />
              <h3 className="text-white font-bold text-xs">مسؤول المنطقة</h3>
            </button>
          )}
          {user ? (
  <Link href="/special-order" className="glass rounded-2xl p-3 text-center hover:bg-white/10 transition-all border border-pink-500/30 active:scale-95 relative">
    <Sparkles className="w-6 h-6 text-pink-400 mx-auto mb-1" />
    <h3 className="text-white font-bold text-xs">اطلب أي شي تريده</h3>
    <p className="text-white/60 text-xs">من أي محل - نجبلك ياه</p>
  </Link>
) : (
  <button onClick={() => router.push('/login')} className="glass rounded-2xl p-3 text-center border border-pink-500/30 active:scale-95 relative">
    <LockBadge />
    <Sparkles className="w-6 h-6 text-pink-400 mx-auto mb-1" />
    <h3 className="text-white font-bold text-xs">اطلب أي شي تريده</h3>
    <p className="text-white/60 text-xs">من أي محل</p>
  </button>
)}

          {user? (
            user.taxi === 'yes'? (
              <Link href="/taxi" className="glass rounded-2xl p-4 text-center hover:bg-white/10 transition-all border border-yellow-500/30 active:scale-95 relative">
                <Car className="w-7 h-7 text-yellow-400 mx-auto mb-2" />
                <h3 className="text-white font-bold text-sm">MD-TAXI</h3>
              </Link>
            ) : user.taxi === 'no'? (
              <div className="glass rounded-2xl p-4 text-center border border-red-500/40 relative opacity-80">
                <div className="absolute top-2 right-2 w-6 h-6 bg-red-500/20 rounded-full flex items-center justify-center border border-red-500/30">
                  <Lock className="w-3 h-3 text-red-400" />
                </div>
                <Car className="w-7 h-7 text-gray-400 mx-auto mb-2" />
                <h3 className="text-white font-bold text-sm">MD-TAXI</h3>
                <p className="text-red-300 text- mt-1 leading-tight"> الخدمة غير متاحة حاليا <br/>تواصل مع فريق الدعم</p>
              </div>
            ) : null
          ) : (
            <button onClick={() => router.push('/login')} className="glass rounded-2xl p-4 text-center hover:bg-white/10 transition-all border border-yellow-500/30 active:scale-95 relative">
              <LockBadge />
              <Car className="w-7 h-7 text-yellow-400 mx-auto mb-2" />
              <h3 className="text-white font-bold text-sm">MD-TAXI</h3>
            </button>
          )}

          <button onClick={() => user? setShowKings(true) : router.push('/login')} className="rounded-2xl p-3 text-center active:scale-95 relative overflow-hidden group border border-yellow-400/50"
            style={{ background: 'linear-gradient(135deg, #FFD70015, #FFA50025)', boxShadow: '0 0 20px rgba(255,215,0,0.3)' }}>
            {!user && <LockBadge />}
            <Crown className="w-6 h-6 text-yellow-400 mx-auto mb-1 animate-pulse drop-shadow-[0_0_8px_gold]" />
            <h3 className="text-yellow-300 font-bold text-xs">👑 ملك المتجر</h3>
            <p className="text-white/80 mt-1 truncate text-xs">{kingsData?.top1? `${kingsData.top1.display_name} - ${kingsData.top1.tier_name}` : 'جاري...'}</p>
            <p className="text-yellow-200/60 text-xs">{user? 'اضغط للعرض' : 'سجل دخول'}</p>
          </button>

          {user && tierData? (
            <Link href="/dashboard" className="glass rounded-2xl p-4 text-center hover:bg-white/10 transition-all active:scale-95 relative overflow-hidden group col-span-2 md:col-span-2" style={{ borderColor: tierData.current.color, borderWidth: '1px', background: `linear-gradient(135deg, ${tierData.current.color}15, transparent)` }}>
              <div className="absolute top-0 right-0 w-20 h-20 rounded-full blur-2xl opacity-20 -mr-10 -mt-10" style={{ background: tierData.current.color }}></div>
              <div className="w-10 h-10 mx-auto mb-2 rounded-xl flex items-center justify-center relative" style={{ background: tierData.current.color }}>
                <Crown className="w-6 h-6 text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)] group-hover:scale-110 transition-transform" />
              </div>
              <h3 className="text-white font-bold text-sm" style={{ color: tierData.current.color }}>{tierData.current.tier_name}</h3>
              <p className="text-xs mt-1 font-bold" style={{ color: tierData.current.color }}>خصمك {tierData.actual_discount}%</p>
              <div className="w-full bg-white/10 rounded-full h-1.5 mt-2 overflow-hidden">
                <div className="h-1.5 rounded-full transition-all" style={{ width: `${tierData.fill_percent}%`, background: tierData.current.color }}></div>
              </div>
            </Link>
          ) : user? (
            <div className="glass rounded-2xl p-4 text-center border border-white/10 opacity-50 col-span-2 relative">
              <Crown className="w-7 h-7 text-gray-400 mx-auto mb-2 animate-pulse" />
              <h3 className="text-white font-bold text-sm">...</h3>
            </div>
          ) : (
            <button onClick={() => router.push('/login')} className="glass rounded-2xl p-4 text-center border border-white/10 active:scale-95 col-span-2 relative">
              <LockBadge />
              <Crown className="w-7 h-7 text-gray-400 mx-auto mb-2" />
              <h3 className="text-white font-bold text-sm">مرتبتي</h3>
            </button>
          )}
        </div>
                {/* === تتبع شحنة MD Express - مفتوح للكل === */}
        <div className="flex items-center gap-2 rounded-2xl p-2 mb-6 border border-yellow-400/40" style={{ background: 'rgba(0,0,0,0.55)' }}>
          <span className="shrink-0 text-yellow-400 font-black text-xs px-1">📦 تتبع شحنتك</span>
          <input
            value={trackCode}
            onChange={(e) => setTrackCode(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") goTrack(); }}
            placeholder="MD-123456789"
            dir="ltr"
            className="flex-1 min-w-0 bg-white text-black rounded-xl px-3 py-2 font-bold text-sm text-center outline-none"
          />
          <button
            onClick={goTrack}
            className="shrink-0 bg-yellow-400 text-black font-black text-sm px-4 py-2 rounded-xl active:scale-95 transition"
          >
            تتبع
          </button>
        </div>


                {/* === بوكس العروض - منفرد - فوق الاقسام === */}
        <Link href="/product-offers" className="block rounded-3xl p-5 mb-8 relative overflow-hidden active:scale-[0.98] transition-all" style={{ background: 'linear-gradient(135deg, #ef4444 0%, #f97316 50%, #FFD700 100%)', boxShadow: '0 10px 30px rgba(239,68,68,0.4)' }}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center text-3xl shadow-lg shrink-0">🔥</div>
              <div>
                <h3 className="text-white font-black text-xl md:text-2xl leading-tight">العروض - خصومات اليوم</h3>
                <p className="text-white/90 text-xs md:text-sm font-bold mt-1">كل المنتجات اللتي عليها عروض و خصومات - من كل المتاجر - </p>
              </div>
            </div>
            <div className="shrink-0 flex flex-col items-center gap-1">
              <span className="bg-white text-red-600 font-black text-xs md:text-sm px-4 py-2 rounded-full shadow-lg">شاهد العروض ←</span>
              <span className="bg-black/30 text-white text- font-bold px-3 py-1 rounded-full">وفر اليوم</span>
            </div>
          </div>
        </Link>

        

        <h2 className="text-white font-bold text-lg mb-4">تصفح حسب القسم</h2>
        <div className="grid grid-cols-3 md:grid-cols-5 gap-3 mb-8">
          {categories.map((cat, index) => (
            <Link key={cat.id} href={`/category/${cat.id}`} className="glass rounded-2xl p-3 text-center hover:bg-white/10 transition-all group active:scale-95">
              <div className="relative aspect-square bg-white/5 rounded-xl mb-2 overflow-hidden flex items-center justify-center p-2">
                {cat.image && (
                  <Image src={cat.image} alt={cat.name} fill sizes="200px" className="object-contain p-2 group-hover:scale-110 transition-all duration-300" unoptimized loading="eager" priority={index < 3} fetchPriority={index < 3? "high" : "low"} />
                )}
              </div>
              <h3 className="text-white font-semibold text-xs">{cat.name}</h3>
            </Link>
          ))}
        </div>
      </div>

      {showKings && kingsData && (
        <div onClick={()=>setShowKings(false)} className="fixed inset-0 bg-black/70 z-[9999] flex justify-center items-start p-4 overflow-y-auto" style={{ overscrollBehavior: 'contain' }}>
          <div onClick={e=>e.stopPropagation()} className="glass w-full max-w-md rounded-2xl p-5 mt-8 mb-8" style={{background:'#1a1a3e', maxHeight:'85vh', overflowY:'auto', overscrollBehavior:'contain'}} onTouchMove={e=>e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4 sticky top-0 bg-[#1a1a3e] py-2 z-10">
              <h2 className="text-white font-bold text-lg">👑 لائحة الملوك</h2>
              <button onClick={()=>setShowKings(false)} className="text-white/60 w-8 h-8 bg-white/10 rounded-full flex items-center justify-center">✕</button>
            </div>
            {kingsData.top1 && (
              <div className="mb-4 p-3 rounded-xl border" style={{background: `${kingsData.top1.color}20`, borderColor: kingsData.top1.color}}>
                <p className="text-xs opacity-70 text-white">👑 ملك المتجر الحالي</p>
                <p className="text-white font-bold">{kingsData.top1.display_name} - {kingsData.top1.tier_name}</p>
              </div>
            )}
            {Object.entries(kingsData.grouped).map(([slug, users])=>(
              <div key={slug} className="mb-4 pb-3 border-b border-white/10">
                <h3 className="text-white/80 text-sm font-bold uppercase mb-2">{slug} ({users.length})</h3>
                {users.length===0? <p className="text-white/30 text-xs">لا يوجد ملوك بعد</p> :
                  users.map((u,i)=>(
                    <div key={u.customer_id} className="flex justify-between py-2">
                      <span className="text-white text-sm">{i+1}. {u.display_name}</span>
                      <span className="text-white/60 text-xs">{Math.floor(u.total_spent/1000000)}M - {u.points} نقطة</span>
                    </div>
                  ))
                }
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
