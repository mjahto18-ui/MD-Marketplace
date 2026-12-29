export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = 'force-no-store';

import { NextResponse } from "next/server";
import { getSupabase as getSupabaseLib } from "@/lib/supabase";

function getSupabase() {
  return getSupabaseLib();
}

function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // كيلو
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c; // كيلو
}
// === جديد: هل المتجر فاتح هلق؟ - بس Geofence - Global دايما فاتح - 72 ساعة ===
function isStoreOpenNow(store) {
  if (!store) return true
  // Global - دايما فاتح - توصيل 72 ساعة - ما بينطبق عليه دوام
  if (store.coverage_type === 'global') return true
  // Status inactive - مسكر
  if (store['Status'] === 'inactive') return false

  const openTime = store['Open Time']
  const closeTime = store['Close Time']
  // اذا ما حاطط دوام - منعتبره فاتح
  if (!openTime || !closeTime) return true

  // وقت هلق - بلبنان - Asia/Beirut
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Beirut' }))
  const toMin = (t) => {
    const [h, m] = String(t).split(':').map(Number)
    return h * 60 + (m || 0)
  }
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const openMin = toMin(openTime)
  const closeMin = toMin(closeTime)

  if (closeMin > openMin) return nowMin >= openMin && nowMin < closeMin // دوام عادي 09:00 - 23:00
  return nowMin >= openMin || nowMin < closeMin // دوام بيقطع نص الليل 20:00 - 02:00
}

// === عروض - هل العرض شغال هلق؟ حسب التاريخ ===
function isOfferActiveNow(row) {
  const raw = row["Is Offer"];
  const isOffer = String(raw || "").toUpperCase() === "TRUE" || raw === true;
  if (!isOffer) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (row["Offer Start"]) {
    const s = new Date(row["Offer Start"]);
    s.setHours(0, 0, 0, 0);
    if (today < s) return false;
  }
  if (row["Offer End"]) {
    const e = new Date(row["Offer End"]);
    e.setHours(0, 0, 0, 0);
    if (today > e) return false;
  }
  return true;
}

export async function GET(req) {
  try {
    const storeID = req.nextUrl.searchParams.get("storeID");
    const search = req.nextUrl.searchParams.get("search")?.trim() || "";
    const subCategory = req.nextUrl.searchParams.get("subCategory")?.trim() || "";
    const countsOnly = req.nextUrl.searchParams.get("counts") === "1";

    const limit = parseInt(req.nextUrl.searchParams.get("limit") || "20", 10);
    const page = parseInt(req.nextUrl.searchParams.get("page") || "1", 10);
    const lat = parseFloat(req.nextUrl.searchParams.get("lat"));
    const lng = parseFloat(req.nextUrl.searchParams.get("lng"));
    const onlyOffers = req.nextUrl.searchParams.get("onlyOffers") === "1" || req.nextUrl.searchParams.get("onlyOffers") === "true";

    const supabase = getSupabase();

    // === 1. اذا في موقع، حدد الأبراج يلي بتغطي الزبون ===
    let allowedStoreIds = null; // null = ما في فلتر
    let coveringCenters = [];
    let globalStoreIds = [];
    
    // جيب كل متاجر Global مرة وحدة - بتوصل لكل لبنان
    const { data: globalStoresRaw } = await supabase
      .from('stores')
      .select('"Store ID"')
      .eq('Status', 'Active')
      .eq('coverage_type', 'global');
    globalStoreIds = (globalStoresRaw||[]).map(s => s['Store ID']);

    if (lat && lng) {
      const { data: centersRaw } = await supabase
        .from('geofence_centers')
        .select('*');
      const centers = (centersRaw||[]).filter(c => c.is_active === true && c.cart_enabled === true);

      // أي برج بيغطي الزبون؟
      for (let c of (centers||[])) {
        const dist = getDistance(lat, lng, c.center_lat, c.center_lng);
        if (dist <= c.radius_cart) {
          coveringCenters.push(c);
        }
      }

      // الزبون برا التغطية - رجع بس منتجات Global
      if (coveringCenters.length === 0) {
        // اذا ما في Global كمان، رجع فاضي
        if (globalStoreIds.length === 0) {
          const res = NextResponse.json({
            success: true,
            products: [],
            total: 0,
            page,
            hasMore: false,
            filtered: true,
            allowed: false,
            message: 'خارج نطاق التغطية '
          });
          res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
          res.headers.set('CDN-Cache-Control', 'no-store');
          res.headers.set('Vercel-CDN-Cache-Control', 'no-store');
          return res;
        }
        // برا التغطية بس في Global - كمل لتحت والفلتر رح يكون بس Global
        allowedStoreIds = [...globalStoreIds];
      } else {
        // جوا التغطية: جيب المتاجر النشطة اللي ضمن نفس البرج
        const { data: allStores } = await supabase
          .from('stores')
          .select('"Store ID", "Current Latitude", "Current Longitude", coverage_type')
          .eq('Status', 'Active');

        const nearby = [];
        for (let s of (allStores||[])) {
          if (s.coverage_type === 'global') continue; // Global منضيفو بعدين لحالو
          const sLat = parseFloat(s['Current Latitude']);
          const sLng = parseFloat(s['Current Longitude']);
          if (!sLat || !sLng) continue;
          for (let center of coveringCenters) {
            const d = getDistance(sLat, sLng, center.center_lat, center.center_lng);
            if (d <= center.radius_cart) {
              nearby.push(s['Store ID']);
              break;
            }
          }
        }
        // ادمج: القريبين + كل Global
        allowedStoreIds = [...new Set([...nearby, ...globalStoreIds])];
      }
    }

        // === عدد المنتجات بكل تجزيء - للقائمة ===
    if (countsOnly) {
      const counts = {};
      let total = 0;
      let from = 0;

      while (true) {
        let countsQuery = supabase
          .from('products')
          .select('Category')
          .eq('Active', 'TRUE')
          .eq('Available', 'Yes')
          .gt('Price', 0);

        if (allowedStoreIds !== null) {
          if (allowedStoreIds.length === 0) break;
          countsQuery = countsQuery.in('Store ID', allowedStoreIds);
        }

        if (storeID) {
          if (allowedStoreIds !== null && !allowedStoreIds.includes(String(storeID).trim())) break;
          countsQuery = countsQuery.eq('Store ID', String(storeID).trim());
        }

        const { data: countRows, error: countsError } = await countsQuery.range(from, from + 999);
        if (countsError) throw countsError;
        if (!countRows || countRows.length === 0) break;

        countRows.forEach((row) => {
          const name = String(row.Category || '').trim();
          if (name) counts[name] = (counts[name] || 0) + 1;
        });

        total = total + countRows.length;
        if (countRows.length < 1000) break;
        from = from + 1000;
      }

      const res = NextResponse.json({
        success: true,
        counts,
        total,
        filtered: allowedStoreIds !== null,
        allowed: true,
        covering_centers: coveringCenters.map(c => c.name)
      });
      res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      return res;
    }

    // === 2. ابنِ كويري المنتجات ===
        let query = supabase.from('products').select('"Product ID", "Store ID", "Product Name", Category, Unit, Price, Image, Description, Available, "Stock Qty", Active, "Weight Points", "Size", "Old Price", "Offer Price", "Is Offer", "Offer Start", "Offer End"', { count: 'exact' });

    // بس المقبول - للزبون
    query = query.eq('Active', 'TRUE');
    query = query.eq('Available', 'Yes');
    query = query.gt('Price', 0);
        // === جديد: بس العروض ===
    if (onlyOffers) {
      query = query.eq('Is Offer', 'TRUE');
    }

    // اذا في فلتر أبراج - طبقو
    if (allowedStoreIds !== null) {
      if (allowedStoreIds.length === 0) {
        const res = NextResponse.json({
          success: true,
          products: [],
          total: 0,
          page,
          hasMore: false,
          filtered: true,
          allowed: true,
          covering_centers: coveringCenters.map(c => c.name)
        });
        res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
        res.headers.set('CDN-Cache-Control', 'no-store');
        res.headers.set('Vercel-CDN-Cache-Control', 'no-store');
        return res;
      }
      query = query.in('Store ID', allowedStoreIds);
    }

    if (storeID) {
      // اذا المتجر المطلوب مش ضمن نطاق الزبون وغير Global، رجع فاضي
      if (allowedStoreIds !== null && !allowedStoreIds.includes(String(storeID).trim())) {
        const res = NextResponse.json({
          success: true,
          products: [],
          total: 0,
          page,
          hasMore: false,
          filtered: true,
          allowed: false,
          message: 'هالمتجر مش ضمن برجك '
        });
        res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
        res.headers.set('CDN-Cache-Control', 'no-store');
        res.headers.set('Vercel-CDN-Cache-Control', 'no-store');
        return res;
      }
      query = query.eq('Store ID', String(storeID).trim());
    }

        if (search) {
      query = query.ilike('Product Name', `%${search}%`);
    }

    if (subCategory) {
      query = query.eq('Category', subCategory);
    }

    const from = (page - 1) * limit;
    const to = from + limit - 1;
    
        const { data: productsRows, count, error } = await query.order('"Product ID"', { ascending: true }).range(from, to);

    // وصلنا لآخر المنتجات - هيدا مش خطأ - رجع فاضي و hasMore false
    if (error && error.code === 'PGRST103') {
      const res = NextResponse.json({
        success: true,
        products: [],
        total: 0,
        page,
        hasMore: false,
        filtered: allowedStoreIds !== null,
        allowed: true,
        covering_centers: coveringCenters.map(c => c.name)
      });
      res.headers.set('Cache-Control', 'no-store');
      return res;
    }

    if (error) throw error;

    // === جيب الصور المتعددة من product_images ===
let imagesMap = {}
const pIds = (productsRows||[]).map(r => r['Product ID']).filter(Boolean)
if (pIds.length) {
  const { data: imgs } = await supabase
    .from('product_images')
    .select('product_id, image_url, sort_order')
    .in('product_id', pIds)
    .order('sort_order', { ascending: true })
  ;(imgs||[]).forEach(im => {
    if (!imagesMap[im.product_id]) imagesMap[im.product_id] = []
    imagesMap[im.product_id].push(im.image_url)
  })
}

    // جلب اسماء المتاجر وانواعها للمنتجات المعروضة فقط
    const storeIds = [...new Set((productsRows||[]).map(r => r['Store ID']).filter(Boolean))];
    let storesMap = {};
    if (storeIds.length > 0) {
      const { data: storesValues } = await supabase.from('stores').select('"Store ID", "Store Name", coverage_type, "Status", "Open Time", "Close Time"').in('Store ID', storeIds);
       (storesValues||[]).forEach(s => {
        storesMap[s['Store ID']] = { name: s['Store Name'], coverage_type: s.coverage_type || 'geofence', status: s['Status'] || 'Active', openTime: s['Open Time'] || null, closeTime: s['Close Time'] || null, storeOpen: isStoreOpenNow(s) };
      });
    }

    const products = (productsRows||[]).map((row) => {
            const sInfo = storesMap[row['Store ID']] || { name: "متجر محذوف", coverage_type: 'geofence', status: 'Active', openTime: null, closeTime: null, storeOpen: true };
      return {
        productID: row['Product ID'],
        storeID: row['Store ID'],
        name: row['Product Name'],
        category: row['Category'],
        unit: row['Unit'],
        price: Number(row['Price']),
        image: row['Image'],
        images: imagesMap[row['Product ID']]?.length ? imagesMap[row['Product ID']] : (row['Image'] ? [row['Image']] : []),
        size: row['Size'] || null,
        description: row['Description'],
        available: row['Available'],
        stock: Number(row['Stock Qty']),
        active: row['Active'],
        weightPoint: Number(row['Weight Points']),
        oldPrice: Number(row["Old Price"] || 0),
        offerPrice: Number(row["Offer Price"] || 0),
        isOffer: String(row["Is Offer"] || "").toUpperCase() === "TRUE" || row["Is Offer"] === true,
        offerStart: row["Offer Start"] || null,
        offerEnd: row["Offer End"] || null,
        discountPercent: (isOfferActiveNow(row) && Number(row["Old Price"] || 0) > 0 && Number(row['Price']) > 0 && Number(row["Old Price"]) > Number(row['Price'])) ? Math.round(((Number(row["Old Price"]) - Number(row['Price'])) / Number(row["Old Price"])) * 100) : 0,
        isOfferActive: isOfferActiveNow(row),
        storeName: sInfo.name,
        coverage_type: sInfo.coverage_type,
        storeOpen: sInfo.storeOpen ?? true,
        storeOpenTime: sInfo.openTime || null,
        storeCloseTime: sInfo.closeTime || null,
        storeStatus: sInfo.status || 'Active',
      };
    });

    // === جديد: اذا طلبنا بس العروض - منفلتر حسب التاريخ ===
    const finalProducts = onlyOffers ? products.filter(p => p.isOfferActive) : products;

    const res = NextResponse.json({
      success: true,
      products: finalProducts,
      total: onlyOffers ? finalProducts.length : (count || 0),
      page,
      hasMore: from + products.length < (count || 0),
      filtered: allowedStoreIds !== null,
      allowed: true,
      covering_centers: coveringCenters.map(c => c.name)
    });
    res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    res.headers.set('Pragma', 'no-cache');
    res.headers.set('Expires', '0');
    res.headers.set('CDN-Cache-Control', 'no-store');
    res.headers.set('Vercel-CDN-Cache-Control', 'no-store');
    return res;

  } catch (err) {
    console.error("Products GET Error:", err);
    const res = NextResponse.json(
      { success: false, message: "خطأ بجلب المنتجات" },
      { status: 500 }
    );
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
}
