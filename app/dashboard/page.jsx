"use client";
import { useEffect, useState } from "react";
import { User, Package, MapPin, LogOut, ShoppingBag, MessageCircle, ChevronRight, Bell, Star, Wallet, RefreshCcw, Gift, Crown, TrendingUp, Clock, Timer, Shield, Network } from "lucide-react";
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';

const Map = dynamic(() => import('@/components/Map'), { ssr: false });

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notificationCount, setNotificationCount] = useState(0);
  const [balance, setBalance] = useState({ points: 0, wallet: 0, total_spent: 0 });
  const [orders, setOrders] = useState([]);
  const [pendings, setPendings] = useState([]);
  const [openNotifications, setOpenNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [hasNew, setHasNew] = useState(false);
  const [expandedNotificationId, setExpandedNotificationId] = useState(null);
  const [pendingRatingIds, setPendingRatingIds] = useState([]);
  const [protectionCases, setProtectionCases] = useState({});

  const [needsLocationUpdate, setNeedsLocationUpdate] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);

  const [tiers, setTiers] = useState([]);
  const [tierData, setTierData] = useState(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

    useEffect(() => {
    const saved = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("protectionCase_")) {
        saved[key.replace("protectionCase_", "")] = localStorage.getItem(key);
      }
    }
    setProtectionCases(saved);
  }, []);

  const formatTimer = (s) => {
    const m = Math.floor(s / 60).toString().padStart(2, '0');
    const sec = (s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
  };

  useEffect(() => {
    fetch('/api/me', { credentials: 'include' })
  .then(async (res) => {
        if (!res.ok) { window.location.href = '/login'; return; }
        const data = await res.json();
        setUser(data.user);
        setLoading(false);

          if (!data.user.lastLocationUpdate) {
          setNeedsLocationUpdate(true);
        } else {
          const last = new Date(data.user.lastLocationUpdate);
          const now = new Date();
          const diffDays = Math.floor((now - last) / (1000 * 60 * 60 * 24));
          if (isNaN(diffDays) || diffDays >= 15) setNeedsLocationUpdate(true);
        }

        fetch(`/api/my-balance?customerID=${data.user.customerId}`, { credentials: 'include' })
      .then(r => r.json()).then(b => setBalance({ points: b.points || 0, wallet: b.wallet || 0, total_spent: b.total_spent || 0 }));

        fetch('/api/loyalty-tiers', { credentials: 'include' })
      .then(r => r.json()).then(tData => {
          const tiersList = tData.tiers || [];
          setTiers(tiersList);
        });

        fetch(`/api/my-orders?customerID=${data.user.customerId}`, { credentials: 'include' })
      .then(r => r.json()).then(o => setOrders(o.orders || []));

        fetch(`/api/my-pending-overpay?customerID=${data.user.customerId}`, { credentials: 'include' })
      .then(r => r.json()).then(p => setPendings(p.pendings || []));

        fetch(`/api/check-pending-rating?customerID=${data.user.customerId}`, { credentials: 'include' })
      .then(r => r.json()).then(d => setPendingRatingIds(d.pendingIds || []));

      })
  .catch(() => { window.location.href = '/login'; });
  }, []);

  useEffect(() => {
    if(tiers.length > 0 && (balance.points > 0 || balance.total_spent > 0 || balance.wallet >= 0)){
      let current = tiers[0];
      for(let t of tiers){
        if((balance.points||0) >= t.min_points){
          current = t;
        }
      }
      let next = tiers.find(t => t.tier_level === current.tier_level + 1) || null;
      let fill = 1;
      if(current.min_spent && current.min_spent > 0){
        fill = (balance.total_spent||0) / current.min_spent;
      }
      if(fill > 1) fill = 1;
      if(fill < 0) fill = 0;
      let disc = Number(current.base_discount) * fill;
      setTierData({
        current: current,
        next: next,
        fill_rate: fill,
        fill_percent: Math.round(fill * 100),
        actual_discount: Number(disc.toFixed(2)),
        points_needed: next? Math.max(0, next.min_points - (balance.points||0)) : 0,
        spent_needed: next? Math.max(0, next.min_spent - (balance.total_spent||0)) : 0
      });
    }
  }, [balance, tiers]);

  useEffect(() => {
    async function loadNotifications(isFirstLoad = false) {
      try {
        const res = await fetch("/api/get-notifications", {
          method: "POST",
          credentials: 'include',
        });
        const data = await res.json();
        const newNotifications = data.notifications || [];

        if (!isFirstLoad && newNotifications.length > notifications.length) {
          setHasNew(true);
          setTimeout(() => setHasNew(false), 5000);
        }

         setNotifications(newNotifications);
        setNotificationCount(data.unreadCount || 0);
      } catch (e) {
        console.log(e);
      }
    }

    if (user) {
      loadNotifications(true);
      const interval = setInterval(() => loadNotifications(false), 15000);
      return () => clearInterval(interval);
    }
  }, [user, openNotifications, notifications.length]);

  // --- تتبع حي: بس الداتا بتتحدث كل 10 ثواني - مش رفرش للصفحة ---
useEffect(() => {
  if (!user?.customerId) return;

  const interval = setInterval(() => {
    fetch(`/api/my-orders?customerID=${user.customerId}`, { credentials: 'include' })
      .then(r => r.json())
      .then(o => {
        const newOrders = o.orders || [];
        setOrders(newOrders);

        // اذا ما بقى في اوردر Approved ومش مسلّم - وقف التحديث
        const stillActive = newOrders.some(x =>
          x.approvalStatus === "Approved" &&
          x.status !== "Delivered" &&
          x.status !== "Cancelled"
        );
        if (!stillActive) clearInterval(interval);
      })
      .catch(() => {});
  }, 10000);

  return () => clearInterval(interval);
}, [user?.customerId]);

    const openNotification = async (n) => {
    setExpandedNotificationId(expandedNotificationId === n.id ? null : n.id);

    if (!n.id || n.isRead) return;

    // علمها مقروءة عالشاشة دغري - من غير ما نستنى السيرفر
    setNotifications(prev =>
      prev.map(x => x.id === n.id ? { ...x, isRead: true } : x)
    );
    setNotificationCount(prev => Math.max(0, prev - 1));

    // و علمها مقروءة بالجدول
    await fetch('/api/mark-notification-read', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: n.id })
    }).catch(() => {});
  };


  const handleLogout = async () => {
    await fetch('/api/logout', { method: 'POST', credentials: 'include' });
    document.cookie = 'session=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT';
    window.location.href = '/login';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-white">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const latestApproved = orders
.filter(o => o.approvalStatus === "Approved")
.slice(-1)[0];

    // --- FIX: الأجدد فوق بالتاريخ ---
  const sortedOrders = [...orders].sort((a, b) => {
    const da = new Date(a.date || a.RequestDate || a.CeratedDate || 0);
    const db = new Date(b.date || b.RequestDate || b.CeratedDate || 0);
    return db - da;
  });
  const last5Orders = sortedOrders.slice(0, 5);

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950" style={{ direction: "rtl" }}>

      <div className="bg-white/5 backdrop-blur-xl border-b border-white/10 p-4 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto flex items-center justify-between">

          <div className="flex items-center gap-3">
            <button onClick={() => router.push('/shop')} className="bg-white/10 p-2 rounded-xl active:scale-90 transition">
              <ChevronRight className="w-5 h-5 text-white" />
            </button>
            <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center">
              <User className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-white font-bold">اهلاً {user?.name}</h1>
              <p className="text-purple-200 text-xs">{user?.phone}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">

            <div className="relative">
              <button
                
                 onClick={() => {
                  setOpenNotifications(!openNotifications);
                  setHasNew(false);
                }}
                className={`p-2 rounded-xl bg-white/10 active:scale-90 transition relative border
                  ${hasNew? 'animate-bounce bg-yellow-500/30 border-yellow-400' : 'border-transparent'}
                `}
              >
                <Bell className={`w-6 h-6 transition-colors ${hasNew? 'text-yellow-300' : 'text-white'}`} />

                {notificationCount > 0 && (
                  <>
                    <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-600 rounded-full animate-ping"></span>
                    <span className="absolute -top-1 -right-1 bg-red-600 text-white text-xs px-1.5 py-0.5 rounded-full min-w- text-center">
                      {notificationCount}
                    </span>
                  </>
                )}
              </button>

                 {openNotifications && (
                <div className="absolute left-0 top-full mt-3 w- max-w- bg-[#1a1a1a] text-white shadow-2xl rounded-xl p-3 z-50 border border-white/10 max-h- overflow-y-auto">
                  <div className="flex items-center justify-between mb-2 pb-2 border-b border-white/10">
                    <span className="font-bold text-sm">التنبيهات</span>
                    <button
                      onClick={() => setOpenNotifications(false)}
                      className="w-7 h-7 rounded-full bg-white/10 hover:bg-red-500/30 active:scale-90 transition flex items-center justify-center text-sm font-bold"
                    >
                      ✕
                    </button>
                  </div>
                  {notifications.length === 0 && (
                    <div className="text-center py-8 text-gray-400">
                      لا يوجد إشعارات بعد
                    </div>
                  )}

                    {notifications.map((n, i) => (
                    <div
                      key={n.id || i}
                      onClick={() => openNotification(n)}
                      className={`border-b border-white/10 py-3 px-2 rounded-lg mb-2 last:border-0 cursor-pointer ${
                        !n.isRead? "bg-yellow-500/20 border border-yellow-500/30" : "bg-white/[0.03] opacity-60"
                      }`}
                    >
                      <div className={`font-bold text-sm break-words ${i === 0 && hasNew? "text-yellow-300" : "text-white"}`}>
                        {n.title}
                      </div>
                         <div className={`text-sm mt-1 break-words whitespace-pre-wrap leading-relaxed ${!n.isRead? "text-yellow-100" : "text-gray-300"} ${expandedNotificationId === n.id ? "" : "line-clamp-2"}`}>
                        {n.message}
                      </div>
                      {!n.isRead && <div className="text-[10px] text-yellow-300 font-bold mt-1">● جديد - اكبس لتقرا</div>}
                      <div className="text- text-gray-500 mt-2">
                        {n.date}
                      </div>
                    </div>
                  ))}

                </div>
              )}

           </div>

            {needsLocationUpdate? (
              <button
                onClick={() => setShowLocationModal(true)}
                className="bg-red-500/30 border border-red-500/50 px-3 py-2 rounded-xl flex items-center gap-2 hover:bg-red-500/40 transition"
              >
                <RefreshCcw className="w-4 h-4 text-red-300" />
                <span className="text-red-300 text-sm font-bold">تحديث الموقع</span>
              </button>
            ) : (
              <button className="bg-white/10 px-3 py-2 rounded-xl text-white/50 text-sm cursor-default flex items-center gap-2">
                <RefreshCcw className="w-4 h-4 text-white/40" />
                موقعك محدّث
              </button>
            )}

            <button onClick={handleLogout} className="bg-red-500/20 border border-red-500/30 px-3 py-2 rounded-xl flex items-center gap-2 hover:bg-red-500/30 transition active:scale-95">
              <LogOut className="w-4 h-4 text-red-300" />
              <span className="text-red-300 text-sm font-bold hidden sm:block">خروج</span>
            </button>

          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-4 space-y-4 pb-24">

        <div className={`grid gap-3 ${user?.freeDeliveries > 0? 'grid-cols-3' : 'grid-cols-2'}`}>
          <div className="bg-gradient-to-br from-yellow-500/20 to-amber-500/20 backdrop-blur-xl border border-yellow-500/20 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <Star className="w-4 h-4 text-yellow-300" />
              <p className="text-yellow-200 text-xs">نقاطي</p>
            </div>
            <p className="text-white text-2xl font-bold">{balance.points}</p>
            <p className="text-yellow-200/60 text-xs mt-1">نقطة</p>
          </div>

          <div className="bg-gradient-to-br from-emerald-500/20 to-green-500/20 backdrop-blur-xl border border-emerald-500/20 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <Wallet className="w-4 h-4 text-emerald-300" />
              <p className="text-emerald-200 text-xs">محفظتي</p>
            </div>
            <p className="text-white text-xl font-bold">{Number(balance.wallet).toLocaleString()}</p>
            <p className="text-emerald-200/60 text-xs mt-1">ل.ل</p>
          </div>

          {user?.freeDeliveries > 0 && (
            <div className="bg-gradient-to-br from-green-500/20 to-emerald-500/20 backdrop-blur-xl border border-green-500/30 rounded-2xl p-4">
              <div className="flex items-center gap-2 mb-1">
                <Gift className="w-4 h-4 text-green-300" />
                <p className="text-green-200 text-xs">فري دلفري</p>
              </div>
              <p className="text-white text-2xl font-bold">{user.freeDeliveries}</p>
              <p className="text-green-200/60 text-xs mt-1">مجاني</p>
            </div>
          )}
        </div>
              

        {/* --- كرت MD-Marketplace - اسود - نفس الكرت الحقيقي --- */}
          <div className="rounded-xl p-3 border border-[#D4AF37]/40" style={{ background: '#000000' }}>
          <div className="flex justify-between items-center">
            <p className="text-[#D4AF37] font-bold text-xs">MD-Marketplace</p>
            <p className="text-[#D4AF37] text-[10px]">GOLD</p>
          </div>

          <p className="text-[#D4AF37] text-sm font-bold tracking-widest mt-2">{user?.customerId ? `MD-${user.customerId.slice(-8).toUpperCase()}` : 'PHONE'}</p>
            <p className="text-[#D4AF37]/70 text-xs">{user?.name || 'NAME'}</p>
          

          <div className="grid grid-cols-3 gap-2 mt-3 text-center">
            <div>
              <p className="text-[#D4AF37]/70 text-xs">Wallet</p>
              <p className="text-white font-bold">{Number(balance.wallet).toLocaleString()}</p>
            </div>
            <div>
              <p className="text-[#D4AF37]/70 text-xs">Points</p>
              <p className="text-white font-bold">{balance.points}</p>
            </div>
            <div>
              <p className="text-[#D4AF37]/70 text-xs">Free Delivery</p>
              <p className="text-white font-bold">{user?.freeDeliveries || 0}</p>
            </div>
          </div>

                    <button
            onClick={async () => {
              const r = await fetch(`/api/wallet/loyalty?debug=1`);
              const d = await r.json();
              console.log('wallet:', d);
               if (d.saveLink || d.saveUrl || d.url) window.open(d.saveLink || d.saveUrl || d.url, '_blank');
              else alert('ما اشتغل: ' + JSON.stringify(d));
            }}
            className="w-full mt-3 bg-[#D4AF37] text-black py-2 rounded-lg font-black text-xs"
          >
            Add To Google Wallet
          </button>
        </div>
        
 {/* --- كرت Admin Map - بس للأدمن --- */}
{(user?.role === "admin" || user?.role === "Admin" || user?.isAdmin) && (
  <button
    onClick={() => router.push("/admin/map")}
    className="w-full text-right bg-gradient-to-br from-cyan-500/20 to-blue-600/20 backdrop-blur-xl border border-cyan-400/30 rounded-2xl p-4 active:scale-[0.98] transition"
  >
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-cyan-400/20 border border-cyan-300/30 flex items-center justify-center">
          <Network className="w-6 h-6 text-cyan-300" />
        </div>

        <div>
          <p className="text-white font-black">Admin Map</p>
          <p className="text-cyan-100/70 text-xs mt-0.5">
            خريطة المشروع والجداول والوصلات
          </p>
        </div>
      </div>

      <ChevronRight className="w-5 h-5 text-cyan-200 rotate-180" />
    </div>
  </button>
)}

       

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-gradient-to-br from-blue-500/20 to-cyan-500/20 backdrop-blur-xl border border-blue-500/20 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="w-4 h-4 text-blue-300" />
              <p className="text-blue-200 text-xs">إجمالي مدفوعاتي</p>
            </div>
            <p className="text-white text-xl font-bold">{Number(balance.total_spent).toLocaleString()}</p>
            <p className="text-blue-200/60 text-xs mt-1">ل.ل من الأرشيف</p>
          </div>

          <div className="bg-gradient-to-br from-purple-500/20 to-pink-500/20 backdrop-blur-xl border rounded-2xl p-4" style={{ borderColor: tierData?.current?.color || 'rgba(255,255,255,0.1)' }}>
            <div className="flex items-center gap-2 mb-1">
              <Crown className="w-4 h-4" style={{ color: tierData?.current?.color || '#e9d5ff' }} />
              <p className="text-purple-200 text-xs">مرتبتي</p>
            </div>
            <p className="text-white text-xl font-bold" style={{ color: tierData?.current?.color || '#fff' }}>
              {tierData?.current?.tier_name || '...'}
            </p>
            <p className="text-purple-200/60 text-xs mt-1">خصمك: {tierData?.actual_discount || 0}%</p>
          </div>
        </div>

        {tierData && (
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4">
            <div className="flex justify-between items-center mb-2">
              <p className="text-white text-sm font-bold">تقدم المرتبة</p>
              <p className="text-white text-sm">{tierData.fill_percent}%</p>
            </div>
            <div className="w-full bg-white/10 rounded-full h-3 overflow-hidden">
              <div
                className="h-3 rounded-full transition-all duration-700"
                style={{ width: `${tierData.fill_percent}%`, background: tierData.current.color || '#a855f7' }}
              ></div>
            </div>
            <div className="flex justify-between mt-2">
              <p className="text-purple-200/60 text-xs">
                {Number(balance.total_spent).toLocaleString()} / {Number(tierData.current.min_spent).toLocaleString()} ل.ل
              </p>
              <p className="text-purple-200/60 text-xs">
                خصم {tierData.current.base_discount}% → فعلي {tierData.actual_discount}%
              </p>
            </div>
            {tierData.next && (
              <div className="mt-3 bg-white/5 rounded-xl p-3 border border-white/5">
                <p className="text-yellow-200 text-xs">
                  🚀 للـ {tierData.next.tier_name}: بقي {tierData.points_needed} نقطة و {Number(tierData.spent_needed).toLocaleString()} ل.ل
                </p>
              </div>
            )}
          </div>
        )}

        {user?.lat && user?.lng? (
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="w-5 h-5 text-pink-400" />
              <h2 className="text-white font-bold">موقع التوصيل</h2>
            </div>
            <div className="h-48 rounded-xl overflow-hidden mb-3">
              <Map lat={parseFloat(user.lat)} lng={parseFloat(user.lng)} />
            </div>
            <p className="text-purple-200 text-sm">{user?.address}, {user?.area}</p>
          </div>
        ) : (
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="w-5 h-5 text-pink-400" />
              <h2 className="text-white font-bold">موقع التوصيل</h2>
            </div>
            <p className="text-purple-200 text-sm">لم يتم تحديد الموقع بعد</p>
          </div>
        )}

        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 text-purple-400" />
              <h2 className="text-white font-bold">طلباتي</h2>
              <span className="bg-white/10 text-white/60 text-xs px-2 py-0.5 rounded-full">{orders.length}</span>
            </div>
            {orders.length > 5 && (
              <button onClick={() => router.push('/orders-dashboard')} className="text-purple-300 text-xs font-bold hover:text-white">
                عرض الكل →
              </button>
            )}
          </div>

          {orders.length === 0? (
            <div className="text-center py-8">
              <Package className="w-12 h-12 text-purple-300/50 mx-auto mb-3" />
              <p className="text-purple-200">لا يوجد طلبات بعد</p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {last5Orders.map(o => {
                  const pickupTime = o.pickupAt? new Date(o.pickupAt) : null;
                  const isActiveTimer = pickupTime && (o.status === 'Picked Up' || o.status === 'On The Way');
                  let remaining = 0;
                  let expectedStr = '';
                  let timerBg = 'bg-emerald-500';
                  if(isActiveTimer){
                    const elapsed = Math.floor((now - pickupTime.getTime())/1000);
                    remaining = Math.max(0, 25*60 - elapsed);
                    const expected = new Date(pickupTime.getTime() + 25*60*1000);
                    expectedStr = expected.toLocaleTimeString('en-US', {hour:'2-digit', minute:'2-digit', hour12:true});
                    if(remaining===0) timerBg = 'bg-red-600';
                    else if(remaining<300) timerBg = 'bg-red-500';
                    else if(remaining<600) timerBg = 'bg-yellow-400';
                    else timerBg = 'bg-emerald-500';
                  }
                  const overpay = pendings.find(p => String(p["Request ID"]).trim().toLowerCase() === String(o.requestID).trim().toLowerCase());
                  const deliveredTime = o.deliveredAt ? new Date(o.deliveredAt).getTime() : null;
                  const showProtection = deliveredTime && (now - deliveredTime) < 6 * 60 * 60 * 1000;
                  const savedCaseID = protectionCases[o.requestID];

                  return (
                  <div key={o.requestID} className="bg-white/5 rounded-xl p-3 border border-white/5">
                    <div className="flex justify-between items-center">
                      <p className="text-white font-bold text-sm">#{o.requestID.slice(-6)}</p>
                      <div className="flex items-center gap-2">
                        {isActiveTimer && (
                          <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/20 font-black text-xs ${timerBg} ${remaining<600 && remaining!==0? 'text-black' : 'text-white'} shadow-lg`}>
                            <Timer className="w-3.5 h-3.5" />
                            <span>{remaining===0? 'تأخر!' : formatTimer(remaining)}</span>
                          </div>
                        )}
                        <span className="text-xs px-2 py-1 rounded-full bg-yellow-500/20 text-yellow-200 border border-yellow-500/20">{o.status}</span>
                      </div>
                    </div>

                    {overpay && (
                      <div className="mt-2 bg-yellow-500/20 border border-yellow-500/30 rounded-xl p-2.5 flex justify-between items-center">
                        <p className="text-yellow-200 text-xs font-bold">عندك {Number(overpay.Net).toLocaleString()} ل.س فرق بالفاتورة</p>
                        <button onClick={() => router.push(`/donate/${overpay["Pending ID"]}`)} className="bg-yellow-400 text-black px-3 py-1 rounded-full text-xs font-black active:scale-95">
                          اختار
                        </button>
                      </div>
                    )}

                    {pendingRatingIds.includes(o.requestID) && (
                      <div className="mt-2 bg-gradient-to-r from-yellow-500/20 via-amber-400/20 to-yellow-500/20 border border-yellow-500/40 rounded-xl p-2.5 flex justify-between items-center shadow-[0_0_20px_rgba(234,179,8,0.15)]">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-yellow-400 to-amber-500 flex items-center justify-center shadow-[0_2px_8px_rgba(234,179,8,0.4)]">
                            <Star className="w-4 h-4 text-black fill-black" />
                          </div>
                          <p className="text-yellow-100 text-xs font-bold">قيّم السائق  لتجربة قادمة احسن</p>
                        </div>
                        <button onClick={() => router.push(`/rate/${o.requestID}`)} className="bg-gradient-to-r from-yellow-400 to-amber-500 text-black px-4 py-1.5 rounded-full text-xs font-black active:scale-95 shadow-[0_0_15px_rgba(251,191,36,0.5)] hover:shadow-[0_0_20px_rgba(251,191,36,0.7)] transition-all">
                          قيّم ⭐
                        </button>
                      </div>
                    )}

                 {showProtection && (
                <div className="mt-2 bg-white/[0.07] border border-white/10 rounded-xl p-2.5 flex justify-between items-center">
               <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-purple-300" />
              <p className="text-purple-100 text-xs font-bold">{savedCaseID ? "تم استلام بلاغك" : "في مشكلة بهالطلب؟"}</p>
               </div>
               {savedCaseID ? (
                 <span className="bg-white/5 border border-white/10 text-purple-200 px-4 py-1.5 rounded-full text-xs font-black">
                   {savedCaseID}
                 </span>
               ) : (
                 <button onClick={() => router.push(`/protection-cases?order=${o.requestID}`)} className="bg-white/10 border border-white/20 text-white px-4 py-1.5 rounded-full text-xs font-black active:scale-95">
                   بلاغ
                 </button>
               )}
             </div>
             )}


                    {isActiveTimer && (
                      <div className="mt-2 bg-white/[0.07] border border-white/10 rounded-lg px-3 py-2 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-purple-300" />
                          <span className="text-purple-200 text-xs">الوقت المتوقع للتوصيل:</span>
                        </div>
                        <span className="text-white font-bold text-sm">{expectedStr}</span>
                      </div>
                    )}

                    <p className="text-purple-300/60 text-xs mt-1">{o.date}</p>
                    <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
                      <div>
                        <p className="text-white/40">قبل التوصيل</p>
                        <p className="text-white font-bold">{Number(o.itemsCost||0).toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-white/40">التوصيل</p>
                        <p className="text-white">{o.freeUsed? 'مجاني' : Number(o.deliveryFee||0).toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-white/40">المجموع</p>
                        <p className="text-green-300 font-bold">{Number(o.total||0).toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
              {orders.length > 5 && (
                <button onClick={() => router.push('/orders-dashboard')} className="w-full mt-4 bg-white/5 border border-white/10 text-white py-3 rounded-xl font-bold text-sm hover:bg-white/10 transition">
                  عرض كل الطلبات ({orders.length}) →
                </button>
              )}
            </>
          )}
        </div>

        {latestApproved && latestApproved.customerLat && latestApproved.customerLng && (
          <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4 mt-4">
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="w-5 h-5 text-purple-400" />
              <h2 className="text-white font-bold">خريطة الطلب الحالي</h2>
            </div>
            <div className="h-48 rounded-xl overflow-hidden mb-3">
              <Map
                customerLat={latestApproved.customerLat}
                customerLng={latestApproved.customerLng}
                driverLat={latestApproved.driverLat}
                driverLng={latestApproved.driverLng}
              />
            </div>
            <p className="text-purple-200 text-sm">
              الطلب رقم #{latestApproved.requestID.slice(-6)}
              {latestApproved.driverLat && latestApproved.driverLng? " - السائق في الطريق 🛵" : " - بانتظار السائق"}
            </p>
          </div>
        )}

        <button onClick={() => window.location.href = '/shop'} className="w-full bg-gradient-to-r from-pink-500 to-purple-600 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 active:scale-95 transition">
          <ShoppingBag className="w-5 h-5" />
          تصفح المتجر
        </button>

      </div>

<a
  href="https://wa.me/966558224093?text=مرحبا، بدي استفسر عن طلبي"
  target="_blank"
  rel="noopener noreferrer"
  aria-label="MD-Marketplace AI على WhatsApp"
  className="fixed bottom-6 right-6 z-50 flex flex-col items-center group"
>
  <div className="relative">
    <div
      className="
        w-16 h-16
        rounded-full
        bg-gradient-to-br from-purple-600 via-pink-500 to-purple-700
        flex items-center justify-center
        shadow-[0_8px_30px_rgba(168,85,247,0.45)]
        border-2 border-white/20
        transition-all duration-300
        group-hover:scale-110
        group-active:scale-95
      "
    >
      <span className="text- leading-none">
        🤖
      </span>
    </div>
    <span
      className="
        absolute
        -top-2
        -right-2
        min-w-
        h-
        px-1.5
        rounded-full
        bg-white
        text-purple-700
        text-
        font-black
        flex items-center justify-center
        shadow-md
        border border-purple-100
      "
    >
      AI
    </span>
  </div>
  <div
    className="
      mt-2
      px-3
      py-1.5
      rounded-full
      bg-white
      text-[#11183f]
      text-
      font-black
      shadow-lg
      whitespace-nowrap
      border border-purple-100
      transition-all
      group-hover:scale-105
    "
  >
    MD-Marketplace AI
  </div>
</a>

      {showLocationModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white/10 border border-white/20 rounded-2xl p-6 w-80 text-center">
            <h2 className="text-white font-bold mb-3">تحديث موقعك</h2>
            <p className="text-purple-200 text-sm mb-4">
              هذا الاجراء يساعدنا في تحديد بياناتك إذا تغيّر عنوان إقامتك.
            </p>
            <p className="text-white font-bold text-sm mb-4">
            بعدك ساكن نفس عنوانك ؟
             </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={async () => {
                  await fetch('/api/update-location-date', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ customerID: user.customerId })
                  });
                  setNeedsLocationUpdate(false);
                  setShowLocationModal(false);
                }}
                className="bg-green-500/30 border border-green-500/50 px-4 py-2 rounded-xl text-white font-bold"
              >
                نعم بعدني
              </button>
              <button
                onClick={async () => {
                  if (navigator.geolocation) {
                    navigator.geolocation.getCurrentPosition(async (pos) => {
                      await fetch('/api/update-location', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          customerID: user.customerId,
                          lat: pos.coords.latitude,
                          lng: pos.coords.longitude
                        })
                      });
                      setNeedsLocationUpdate(false);
                      setShowLocationModal(false);
                    });
                  }
                }}
                className="bg-red-500/30 border border-red-500/50 px-4 py-2 rounded-xl text-white font-bold"
              >
                لا غيرتو
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
