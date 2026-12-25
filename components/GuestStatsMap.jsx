"use client";

import { useEffect, useMemo, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

// دبوس واحد - صغير ومرتب
function makeGuestPin() {
  const el = document.createElement('div');
  el.innerHTML = `
    <div style="position:relative; width:24px; height:30px; cursor:pointer;">
      <div style="width:24px; height:24px; background:#ef4444; border-radius:50%; border:2px solid white; box-shadow:0 2px 6px rgba(0,0,0,0.3); display:flex; align-items:center; justify-content:center;">
        <div style="width:8px; height:8px; background:white; border-radius:50%;"></div>
      </div>
      <div style="width:0; height:0; border-left:6px solid transparent; border-right:6px solid transparent; border-top:10px solid #ef4444; margin:-2px auto 0 auto;"></div>
    </div>
  `;
  return el;
}

// غروب - أكبر شوي بس مو ضخم
function makeGuestClusterPin(count) {
  const el = document.createElement('div');
  el.innerHTML = `
    <div style="position:relative; width:32px; height:40px; cursor:pointer;">
      <div style="width:32px; height:32px; background:#1e40af; border-radius:50%; border:2px solid white; box-shadow:0 2px 8px rgba(30,64,175,0.4); display:flex; align-items:center; justify-content:center;">
        <span style="color:white; font-weight:800; font-size:13px;">${count}</span>
      </div>
      <div style="width:0; height:0; border-left:7px solid transparent; border-right:7px solid transparent; border-top:11px solid #1e40af; margin:-2px auto 0 auto;"></div>
    </div>
  `;
  return el;
}

// هيدي بتحسب المسافة بين نقطتين بالمتر
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// منهرب النص قبل ما نحطو بالبوب أب
function escapeHtml(text) {
  return String(text || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// هيدا المكون الرئيسي للخريطة
export default function GuestStatsMap({ data = [] }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);

  // هون منجمع الزيارات اللي قريبة من بعض 350 متر بنقطة وحدة
  const points = useMemo(() => {
    const grouped = [];

    data.forEach((item) => {
      if (!item.lat || !item.lng) {
        return;
      }

      let found = null;
      for (let g of grouped) {
        const dist = getDistance(item.lat, item.lng, g.lat, g.lng);
        if (dist <= 350) {
          found = g;
          break;
        }
      }

      if (found) {
        found.count += 1;
        found.lat = (found.lat * (found.count - 1) + Number(item.lat)) / found.count;
        found.lng = (found.lng * (found.count - 1) + Number(item.lng)) / found.count;
        if (item.ip) found.ips.push(item.ip);
        if (item.org) found.orgs.push(item.org);
        if (item.timezone) found.timezones.push(item.timezone);
        if (item.city) found.cities.push(item.city);
      } else {
        grouped.push({
          ...item,
          count: 1,
          lat: Number(item.lat),
          lng: Number(item.lng),
          ips: item.ip ? [item.ip] : [],
          orgs: item.org ? [item.org] : [],
          timezones: item.timezone ? [item.timezone] : [],
          cities: item.city ? [item.city] : [],
        });
      }
    });

    return grouped;
  }, [data]);

  // انشاء الخريطة مرة وحدة
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // هيدي بتزبط العربي على الخريطة - بلا ما الحروف بتطلع مفصولة ومعكوسة
  if (maplibregl.getRTLTextPluginStatus() === 'unavailable') {
    maplibregl.setRTLTextPlugin(
      'https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.2.3/mapbox-gl-rtl-text.js',
      true
    );
  }


    const map = new maplibregl.Map({
      container: containerRef.current,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [35.5, 33.9],
      zoom: 3,
      attributionControl: { compact: true },
    });

        map.addControl(new maplibregl.NavigationControl(), 'top-left');
    map.on('load', () => map.resize());
    setTimeout(() => map.resize(), 300);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [points.length > 0]);

  // رسم الدبابيس والزووم الاوتوماتيك على كل النقاط
  useEffect(() => {
    const map = mapRef.current;
    if (!map || points.length === 0) return;

    //  منشيل الدبابيس القديمة
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    points.forEach((item) => {
      const el = item.count > 1 ? makeGuestClusterPin(item.count) : makeGuestPin();
      const topOrg = item.orgs.length > 0 ? item.orgs[0] : null;

      const popupHtml = `
        <div style="font-size:14px; min-width:200px; direction:rtl; text-align:right;">
          <div style="font-weight:bold;">
            👁 ${escapeHtml(item.city || 'غير معروف')}${item.region ? `, ${escapeHtml(item.region)}` : ''}${item.country ? ` - ${escapeHtml(item.country)}` : ''}
          </div>
          <div style="font-size:12px; margin-top:8px;">
            عدد الزيارات: <b>${item.count}</b> (بـ 350 متر)
          </div>
          ${topOrg ? `<div style="font-size:12px; margin-top:4px; color:#374151;">📡 ${escapeHtml(topOrg)}</div>` : ''}
          ${item.timezone ? `<div style="font-size:12px; margin-top:4px; color:#374151;">🕐 ${escapeHtml(item.timezone)}</div>` : ''}
          <div style="font-size:11px; color:#6b7280; margin-top:8px;">
            ${Number(item.lat).toFixed(5)}, ${Number(item.lng).toFixed(5)}
          </div>
        </div>
      `;

      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
        .setLngLat([item.lng, item.lat])
        .setPopup(new maplibregl.Popup({ offset: 28 }).setHTML(popupHtml))
        .addTo(map);

      markersRef.current.push(marker);
    });

    if (points.length === 1) {
      map.flyTo({ center: [points[0].lng, points[0].lat], zoom: 10, duration: 800 });
    } else {
      const bounds = new maplibregl.LngLatBounds();
      points.forEach((p) => bounds.extend([p.lng, p.lat]));
      map.fitBounds(bounds, { padding: 80, maxZoom: 12, duration: 800 });
    }
  }, [points]);

  if (data.length === 0) {
    return <div className="p-10 text-center text-gray-500">ما في بيانات جغرافية بعد</div>
  }

  if (points.length === 0) {
    return <div className="p-10 text-center text-gray-500">ما في نقاط صالحة للعرض</div>
  }

    return (
    <div ref={containerRef} style={{ height: '600px', width: '100%', background: '#e5e7eb' }} />
  );
}
