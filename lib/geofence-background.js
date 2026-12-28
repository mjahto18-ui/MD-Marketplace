// lib/geofence-background.js
export async function startBackgroundGeofence(userId) {
  try {
    if (typeof window === "undefined") return;
    if (!window.Capacitor) return;

          // البلاغن بينجاب من جسر Capacitor، مش باستيراد
    const BackgroundGeolocation = window.Capacitor.Plugins?.BackgroundGeolocation;
    if (!BackgroundGeolocation) return;

    // مراقب واحد بس، مش كل ما فتح الشوب واحد جديد
    if (window.__mdBgWatcherStarted) return;
    window.__mdBgWatcherStarted = true;
     const watcherId = await BackgroundGeolocation.addWatcher(
      {
        backgroundMessage: "خدماتنا قريبة منك وين ما كنت",
        backgroundTitle: "MD-Marketplace",
        requestPermissions: true,
        stale: false,
        distanceFilter: 100,
      },
      async (pos, error) => {
        try {
          if (error) {
            console.log("BG_GEOFENCE_ERROR", error.code || error.message || error);
            return;
          }
          if (!pos) return;
          const lat = pos.latitude ?? pos.coords?.latitude;
          const lng = pos.longitude ?? pos.coords?.longitude;
          if (!lat || !lng) return;

          const lastTowerId = localStorage.getItem("lastTowerId") || "";
          const res = await fetch("/api/geofence-tower-event", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
            cache: "no-store",
            body: JSON.stringify({ userId, lat, lng, oldTowerId: lastTowerId }),
          });
          const data = await res.json().catch(() => null);
          const newTowerId = data?.towerId || data?.newTowerId || data?.centerId || "";
          if (newTowerId) localStorage.setItem("lastTowerId", String(newTowerId));
          if (data?.towerId === null || data?.towerId === "") localStorage.setItem("lastTowerId", "");
        } catch (e) {}
      }
        );

    console.log("BG_GEOFENCE_STARTED", watcherId);
  } catch (e) {
    window.__mdBgWatcherStarted = false;
    console.log("BG_GEOFENCE_FAILED", e.message || e);
  }
}
