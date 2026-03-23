import { b as private_env } from "./shared-server.js";
const IP_LIMIT = parseInt(private_env.RATE_LIMIT_IP_MAX || "20");
const IP_WINDOW = parseInt(private_env.RATE_LIMIT_IP_WINDOW_MINUTES || "15") * 60 * 1e3;
const SESSION_LIMIT = parseInt(private_env.RATE_LIMIT_SESSION_MAX || "10");
const SESSION_WINDOW = parseInt(private_env.RATE_LIMIT_SESSION_WINDOW_MINUTES || "60") * 60 * 1e3;
const CONCURRENT_MAX = parseInt(private_env.RATE_LIMIT_CONCURRENT_MAX || "50");
const ipLimits = /* @__PURE__ */ new Map();
const sessionLimits = /* @__PURE__ */ new Map();
let activeConcurrent = 0;
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of ipLimits) {
    if (now - entry.windowStart > IP_WINDOW) ipLimits.delete(key);
  }
  for (const [key, entry] of sessionLimits) {
    if (now - entry.windowStart > SESSION_WINDOW) sessionLimits.delete(key);
  }
}, 5 * 60 * 1e3);
function checkIPLimit(ip) {
  const now = Date.now();
  const entry = ipLimits.get(ip);
  if (!entry || now - entry.windowStart > IP_WINDOW) {
    ipLimits.set(ip, { count: 1, windowStart: now });
    return { allowed: true };
  }
  if (entry.count >= IP_LIMIT) {
    const retryAfterMs = IP_WINDOW - (now - entry.windowStart);
    return {
      allowed: false,
      reason: `Terlalu banyak request. Coba lagi dalam ${Math.ceil(retryAfterMs / 6e4)} menit.`,
      retryAfterMs
    };
  }
  entry.count++;
  return { allowed: true };
}
function checkSessionLimit(sessionId) {
  const now = Date.now();
  const entry = sessionLimits.get(sessionId);
  if (!entry || now - entry.windowStart > SESSION_WINDOW) {
    sessionLimits.set(sessionId, { enhancementCount: 1, windowStart: now });
    return { allowed: true };
  }
  if (entry.enhancementCount >= SESSION_LIMIT) {
    const retryAfterMs = SESSION_WINDOW - (now - entry.windowStart);
    return {
      allowed: false,
      reason: `Kamu sudah melakukan ${SESSION_LIMIT} enhancement dalam 1 jam terakhir. Istirahat dulu ya! Coba lagi dalam ${Math.ceil(retryAfterMs / 6e4)} menit.`,
      retryAfterMs
    };
  }
  entry.enhancementCount++;
  return { allowed: true };
}
function checkConcurrentLimit() {
  if (activeConcurrent >= CONCURRENT_MAX) {
    return {
      allowed: false,
      reason: "Server sedang sibuk. Coba lagi beberapa saat lagi."
    };
  }
  activeConcurrent++;
  return { allowed: true };
}
function releaseConcurrent() {
  activeConcurrent = Math.max(0, activeConcurrent - 1);
}
function generateSessionToken() {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");
}
function getClientIP(request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIP = request.headers.get("x-real-ip");
  if (realIP) return realIP;
  return "127.0.0.1";
}
export {
  checkConcurrentLimit as a,
  getClientIP as b,
  checkSessionLimit as c,
  checkIPLimit as d,
  generateSessionToken as g,
  releaseConcurrent as r
};
