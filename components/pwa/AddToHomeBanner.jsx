"use client";
import { useEffect, useState } from "react";

export default function AddToHomeBanner() {
    const [show, setShow] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [showLightHelp, setShowLightHelp] = useState(false);
  const [isSafari, setIsSafari] = useState(true);
  const [deferred, setDeferred] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

    useEffect(() => {
    // جوات التطبيق ما في بانر أبداً
    if (window.Capacitor) return;

   // بوابة الأدمن وكل الصفحات اللي بينوصلا منا
  const path = window.location.pathname;
  const adminArea =
    path.startsWith("/admin") ||
    path.startsWith("/store-owner") ||
    path.startsWith("/driver-owner") ||
    path.startsWith("/taxi-driver") ||
    path.startsWith("/trader-owner");
  setIsAdmin(adminArea);     

    const ua = window.navigator.userAgent;
    const iOS = /iPhone|iPad|iPod/.test(ua);
    const android = /Android/.test(ua);
    setIsIOS(iOS);
    setIsAndroid(android);

    // كمبيوتر أو غير موبايل - ما في بانر
    if (!iOS && !android) return;
    // فحص إذا فاتح من Safari أو من متصفح تاني (Chrome / WhatsApp / Instagram)
    const safariCheck = /Safari/.test(ua) && !/CriOS|FxiOS|OPiOS|EdgiOS|FBAN|FBAV|Instagram/.test(ua);
    setIsSafari(safariCheck);

    // إذا التطبيق مثبّت أصلاً على الشاشة الرئيسية، لا تظهر شي
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone;
    if (isStandalone) return;

    // Android
    const handlePrompt = (e) => {
      e.preventDefault();
      setDeferred(e);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", handlePrompt);

    // فحص آخر مرة سكر فيها البانر (يرجع يطلع بعد 24 ساعة)
    const dismissedAt = localStorage.getItem("pwa_dismissed_at");
    const canShowAgain = !dismissedAt || Date.now() - Number(dismissedAt) > 24 * 60 * 60 * 1000;

    // iOS + Android - اذا ما اجا الحدث - طلع البنر بعد 2 ثانية - مشان ما يضل مخفي
    let timer = null;
    if (canShowAgain) {
      timer = setTimeout(() => setShow(true), 2000);
    }

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", handlePrompt);
    };
  }, []);

  const dismiss = () => {
    setShow(false);
    localStorage.setItem("pwa_dismissed_at", String(Date.now()));
  };

  if (!show) return null;

  return (
    <div className="fixed bottom-4 inset-x-0 z-[9999] px-4" dir="rtl">
      <div className="relative bg-[#0F0F0F] border-2 border-[#FFD700]/50 rounded-3xl p-5 max-w-md mx-auto shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
        <div className="flex justify-between items-start gap-3">
          <div className="flex items-center gap-3">
            <img
              src={isAdmin ? "/icon-dark.png" : "/logo.png"}
              alt={isAdmin ? "MD Admin" : "MD-Marketplace"}
              className="w-12 h-12 rounded-2xl border border-[#FFD700]/30 object-contain bg-white p-1"
            />
            <div className="text-right">
              <div className="text-white font-black text-base">
                📲 ثبّت تطبيق {isAdmin ? "MD Admin" : "MD-Marketplace"}

              </div>
              <div className="text-white/70 text-xs mt-0.5">
                {isIOS
                  ? "ليفتح بلمسة وحدة وتوصلك الإشعارات فوراً حتى لو الموقع مسكر"
                  : "توصيل أسرع + إشعارات فورية حتى لو الموقع مسكر"}
              </div>
            </div>
          </div>
          <button
            onClick={dismiss}
            className="text-white/50 hover:text-white bg-white/10 w-7 h-7 rounded-full flex items-center justify-center text-xs"
          >
            ✕
          </button>
        </div>

        {isIOS ? (
          !isSafari ? (
            // إذا فاتح من واتساب أو كروم عالآيفون
            <div className="mt-4 bg-amber-500/20 border border-amber-500/40 rounded-2xl p-3.5 text-xs text-amber-200 leading-relaxed">
              ⚠ أنت فاتح من متصفح داخلي. لتثبيت التطبيق على الآيفون:
              <div className="font-bold text-white mt-1">
                اكبس على أيقونة البوصلة 🧭 تحت لفتحه في Safari أولاً.
              </div>
            </div>
          ) : (
            // إذا فاتح من Safari
            <>
              <div className="mt-4 bg-white/[0.08] border border-white/10 rounded-2xl p-3.5 text-xs text-white/90 space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="bg-[#FFD700] text-black w-5 h-5 rounded-full flex items-center justify-center font-black shrink-0">
                    1
                  </span>
                  <span>اكبس على زر المشاركة تحت بالنص</span>
                  <span className="inline-flex items-center justify-center bg-blue-500/20 border border-blue-400/40 text-blue-300 px-2 py-0.5 rounded-lg font-bold">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                  </span>
                  </div>

                <div className="flex items-center gap-2">
                  <span className="bg-[#FFD700] text-black w-5 h-5 rounded-full flex items-center justify-center font-black shrink-0">
                    2
                  </span>
                  <span>
                    انزل لتحت واكبس{" "}
                    <span className="bg-[#FFD700] text-black px-2 py-0.5 rounded-md font-black">
                      Add to Home Screen +
                    </span>
                  </span>
                </div>
              </div>

              {/* سهم متحرك بيأشر لتحت مباشرة على زر Share بمتصفح Safari */}
              <div className="flex justify-center mt-2 -mb-7">
                <div className="animate-bounce bg-[#FFD700] text-black w-8 h-8 rounded-full flex items-center justify-center font-black shadow-lg text-lg">
                  ↓
                </div>
              </div>
            </>
          )
                ) : (
          // أندرويد - خيارين والزبون بيختار
          <>
            <div className="mt-4 flex gap-2">
               <a
                href={isAdmin
                  ? "https://github.com/mjahto18-ui/MD-Marketplace/releases/latest/download/MD-Admin.apk"
                  : "https://github.com/mjahto18-ui/MD-Marketplace/releases/latest/download/MD-Marketplace.apk"}
                className="flex-1 h-12 bg-[#FFD700] text-black rounded-2xl font-black text-sm shadow-lg active:scale-95 transition flex items-center justify-center"
              >
                {isAdmin ? "تطبيق الإدارة الكامل ⚡" : "تطبيق MD الكامل ⚡"}
              </a>
             
              <button
                onClick={async () => {
                  if (deferred) {
                    deferred.prompt();
                    await deferred.userChoice;
                    setShow(false);
                  } else {
                    setShowLightHelp(true);
                  }
                }}
                className="flex-1 h-12 bg-white/[0.08] border border-[#FFD700]/50 text-white rounded-2xl font-black text-sm active:scale-95 transition"
              >
                نسخة خفيفة
              </button>
            </div>
            <div className="mt-2 text-center text-[11px] text-white/60">
              الكامل: إشعارات وموقع بالخلفية - الخفيفة: بلا تنزيل ومساحة أقل
            </div>
            {showLightHelp && (
              <div className="mt-3 bg-white/[0.08] border border-white/10 rounded-2xl p-3 text-xs text-white/90">
                1. اكبس على الثلاث نقاط <span className="font-bold text-[#FFD700]">⋮</span> فوق عالزاوية.
                <br />
                2. اختر <span className="font-bold text-[#FFD700]">Install app</span> أو <span className="font-bold text-[#FFD700]">Add to Home screen</span>.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
