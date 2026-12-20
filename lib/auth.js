import { cookies } from "next/headers";
import { getSupabase as getSupabaseLib } from "@/lib/supabase";

function getSupabase() {
  return getSupabaseLib();
}

function parseCookieValue(value) {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch {
    try {
      return JSON.parse(decodeURIComponent(value));
    } catch {
      return null;
    }
  }
}

async function getSessionFromDb(sessionId, type) {
  if (!sessionId) {
    return null;
  }

  const supabase = getSupabase();

  const { data, error } = await supabase
    .from("sessions")
    .select("id, user_id, type, expires_at")
    .eq("id", sessionId)
    .eq("type", type)
    .maybeSingle();

  if (error) {
    console.error("auth - session error:", error.message);
    return null;
  }

  if (!data) {
    return null;
  }

  const expiresAt = new Date(data.expires_at).getTime();
  const now = Date.now();

  if (!expiresAt || expiresAt < now) {
    return null;
  }

  return data;
}

async function getUserFromSupabase(userId) {
  if (!userId) {
    return null;
  }

  const supabase = getSupabase();

  const USER_COLS = '"User ID", "Customer ID", Name, Mobile, Role, Status, Active, "AcceptedTerms", "Store ID", Area, "Related ID", "Taxi_ID", "Trader ID"';
  const { data, error } = await supabase
    .from("users")
    .select(USER_COLS)
    .eq("User ID", userId)
    .maybeSingle();

  if (error) {
    console.error("auth - getUser error:", error.message);
    return null;
  }

  if (!data) {
    return null;
  }

  return data;
}

function isUserActive(user) {
  if (!user) {
    return false;
  }

  const status = String(user["Status"] || "").trim();
  if (status !== "Active") {
    return false;
  }

  const activeRaw = user["Active"];
  const activeStr = String(activeRaw).toLowerCase();
  const isActive = activeRaw === true || activeStr === "true" || activeStr === "1";

  if (!isActive) {
    return false;
  }

  return true;
}

export async function getCustomer() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("session");

  if (!sessionCookie) {
    return null;
  }

  const sessionData = parseCookieValue(sessionCookie.value);

  if (!sessionData || !sessionData.sessionId) {
    return null;
  }

  const session = await getSessionFromDb(sessionData.sessionId, "customer");

  if (!session) {
    return null;
  }

  const user = await getUserFromSupabase(session.user_id);

  if (!user) {
    return null;
  }

  if (!isUserActive(user)) {
    return null;
  }

  const role = String(user["Role"] || "").trim();
  const allowedRoles = ["Admin", "Customer"];

  if (!allowedRoles.includes(role)) {
    return null;
  }

  return user;
}

export async function getStaff() {
  const cookieStore = await cookies();
  const adminCookie = cookieStore.get("admin_session");

  if (!adminCookie) {
    return null;
  }

  const adminData = parseCookieValue(adminCookie.value);

  if (!adminData || !adminData.sessionId) {
    return null;
  }

  const session = await getSessionFromDb(adminData.sessionId, "admin");

  if (!session) {
    return null;
  }

  const user = await getUserFromSupabase(session.user_id);

  if (!user) {
    return null;
  }

  if (!isUserActive(user)) {
    return null;
  }

  const realRole = String(user["Role"] || "").trim();
  const allowedRoles = ["Admin", "Store Owner", "Driver", "Taxi Driver", "Assistant Admin", "Accounting", "Trader"];

  if (!allowedRoles.includes(realRole)) {
    return null;
  }

  return user;
}

export async function getAdmin() {
  const user = await getStaff();

  if (!user) {
    return null;
  }

  const realRole = String(user["Role"] || "").trim();

  if (realRole !== "Admin") {
    return null;
  }

  return user;
}

export async function requireCustomer() {
  const user = await getCustomer();
  return user;
}

export async function requireStaff() {
  const user = await getStaff();
  return user;
}

export async function requireAdmin() {
  const user = await getAdmin();
  return user;
}
