"use client";
import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

// هون التفصيل - اذا اجا "33.89,35.50" بيفصلو لحالو
function parsePos(lat, lng, fallbackLat, fallbackLng){
  // اذا lat فيها فاصلة يعني مجموع
  if(typeof lat === 'string' && lat.includes(',')){
    const [a,b] = lat.split(',').map(s=>parseFloat(s.trim()))
    return [a,b]
  }
  if(typeof lng === 'string' && lng.includes(',')){
    const [a,b] = lng.split(',').map(s=>parseFloat(s.trim()))
    return [a,b]
  }
  const cLat = parseFloat(lat || fallbackLat)
  const cLng = parseFloat(lng || fallbackLng)
  return [cLat, cLng]
}

// هيدي بتحسب المسافة بين نقطتين بالمتر
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function Map({ lat, lng, customerLat, customerLng, driverLat, driverLng }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const customerMarkerRef = useRef(null);
  const driverMarkerRef = useRef(null);
  const lastRouteRef = useRef(null);

  const [cLat, cLng] = parsePos(customerLat, customerLng, lat, lng)
  const [dLat, dLng] = parsePos(driverLat, driverLng, null, null)

  const hasCustomer = !isNaN(cLat) && !isNaN(cLng);
  const hasDriver = driverLat && !isNaN(dLat) && !isNaN(dLng);

  // انشاء الخريطة مرة وحدة
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    if (!hasCustomer) return;

    // هيدي بتزبط العربي على الخريطة
    if (maplibregl.getRTLTextPluginStatus() === 'unavailable') {
      maplibregl.setRTLTextPlugin(
        'https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.2.3/mapbox-gl-rtl-text.js',
        true
      );
    }

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [cLng, cLat],
      zoom: 15,
      scrollZoom: false,
      attributionControl: { compact: true },
    });

    map.on('load', () => {
      map.resize();

      // مصدر خط الطريق
      map.addSource('route-line', {
        type: 'geojson',
        data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] } },
      });

      // إطار أبيض تحت الخط
      map.addLayer({
        id: 'route-casing',
        type: 'line',
        source: 'route-line',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': 'white', 'line-width': 8 },
      });

      // الخط البنفسجي فوقو
      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route-line',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#a855f7', 'line-width': 5 },
      });
    });

    setTimeout(() => map.resize(), 300);

    // علامة الزبون
    const customerEl = document.createElement('div');
    customerEl.style.width = '18px';
    customerEl.style.height = '18px';
    customerEl.style.borderRadius = '50%';
    customerEl.style.background = '#a855f7';
    customerEl.style.border = '3px solid white';
    customerEl.style.boxShadow = '0 2px 8px rgba(0,0,0,0.4)';
    customerMarkerRef.current = new maplibregl.Marker({ element: customerEl })
      .setLngLat([cLng, cLat])
      .addTo(map);

    // علامة السائق
    const driverEl = document.createElement('img');
    driverEl.src = 'https://cdn-icons-png.flaticon.com/512/744/744465.png';
    driverEl.style.width = '35px';
    driverEl.style.height = '35px';
    driverMarkerRef.current = new maplibregl.Marker({ element: driverEl })
      .setLngLat([cLng, cLat])
      .addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      lastRouteRef.current = null;
    };
  }, [hasCustomer]);

  // تحديث المواقع والطريق لما تتغير
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !hasCustomer) return;

    customerMarkerRef.current?.setLngLat([cLng, cLat]);

        if (!hasDriver) {
      if (driverMarkerRef.current) {
        driverMarkerRef.current.getElement().style.display = 'none';
      }
      map.flyTo({ center: [cLng, cLat], zoom: 15, duration: 800 });
      return;
    }

    driverMarkerRef.current?.setLngLat([dLng, dLat]);
    if (driverMarkerRef.current) {
      driverMarkerRef.current.getElement().style.display = '';
    }

    driverMarkerRef.current?.setLngLat([dLng, dLat]);
    driverMarkerRef.current?.getElement().style.display = '';

    map.fitBounds([[cLng, cLat], [dLng, dLat]], { padding: 60, maxZoom: 16, duration: 800 });

    // ما منطلب طريق جديد الا اذا السائق تحرك اكتر من 50 متر
    const last = lastRouteRef.current;
    if (last && getDistance(dLat, dLng, last.lat, last.lng) < 50) {
      return;
    }
    lastRouteRef.current = { lat: dLat, lng: dLng };

    // منرسم الخط - طريق حقيقي او مستقيم اذا فشل الطلب
    const drawLine = (coords) => {
      const source = map.getSource('route-line');
      if (source) {
        source.setData({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: coords },
        });
      } else {
        map.once('load', () => drawLine(coords));
      }
    };

    const url = `https://router.project-osrm.org/route/v1/driving/${dLng},${dLat};${cLng},${cLat}?overview=full&geometries=geojson`;

    fetch(url)
      .then((res) => res.json())
      .then((json) => {
        const coords = json.routes?.[0]?.geometry?.coordinates;
        if (coords && coords.length > 0) {
          drawLine(coords);
        } else {
          drawLine([[dLng, dLat], [cLng, cLat]]);
        }
      })
      .catch(() => {
        drawLine([[dLng, dLat], [cLng, cLat]]);
      });
  }, [cLat, cLng, dLat, dLng, hasCustomer, hasDriver]);

  return <div ref={containerRef} style={{ height: '100%', width: '100%' }} />;
}
