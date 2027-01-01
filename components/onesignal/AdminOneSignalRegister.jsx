"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export default function AdminOneSignalRegister() {
  const pathname = usePathname();

  useEffect(() => {
    const register = async () => {
      try {
        // 1 - بس صفحات الشغل، الزبون ما إلو علاقة
        const adminArea =
          pathname.startsWith("/admin") ||
          pathname.startsWith("/store-owner") ||
          pathname.startsWith("/driver-owner") ||
          pathname.startsWith("/taxi-driver") ||
          pathname.startsWith("/trader-owner");
        if (!adminArea) return;

        // 2 - بس جوات التطبيق الكامل، مش متصفح ولا لايت
        if (!window.Capacitor) return;
        const OS = window.plugins?.OneSignal;
        if (!OS) return;

        // 3 - مين هيدا؟ من admin/me
        const res = await fetch("/api/admin/me", {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!data.logged || !data.userId) return;

        // 4 - إذا انحفظ بهيدي الفتحة، ما منعيد
        const savedKey = "admin_sub_saved_" + data.userId;
        if (sessionStorage.getItem(savedKey)) return;

        // 5 - تجهيز OneSignal وربط التلفون بالمستخدم
        OS.initialize("8736bcd3-452e-4b06-a3c1-0363071f1254");
        try {
          await OS.Notifications.requestPermission(true);
        } catch (e) {}
        try {
          OS.login(String(data.userId));
        } catch (e) {}

        // 6 - نطرة الـ sub id، 10 ثواني مشان النت الضعيف
        let subId = null;
        for (let i = 0; i < 20; i++) {
          subId = OS.User.pushSubscription.id;
          if (subId) break;
          await new Promise((r) => setTimeout(r, 500));
        }
        if (!subId) return;

        // 7 - الحفظ
        const saveRes = await fetch("/api/save-subscription", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: data.userId,
            subscriptionId: subId,
          }),
        });
        const saveData = await saveRes.json();
        if (saveData.success) {
          sessionStorage.setItem(savedKey, subId);
        }
      } catch (e) {}
    };

    register();
  }, [pathname]);

  return null;
}
