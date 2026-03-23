import { g as generateSessionToken, b as getClientIP, d as checkIPLimit } from "../chunks/rate-limiter.js";
const handle = async ({ event, resolve }) => {
  let sessionId = event.cookies.get("pc_session");
  if (!sessionId) {
    sessionId = generateSessionToken();
    event.cookies.set("pc_session", sessionId, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      // Set to true in production
      maxAge: 60 * 60 * 24
      // 24 hours
    });
  }
  event.locals.sessionId = sessionId;
  event.locals.clientIP = getClientIP(event.request);
  if (event.url.pathname.startsWith("/api/")) {
    const ipCheck = checkIPLimit(event.locals.clientIP);
    if (!ipCheck.allowed) {
      return new Response(
        JSON.stringify({ error: ipCheck.reason }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": String(Math.ceil((ipCheck.retryAfterMs || 6e4) / 1e3))
          }
        }
      );
    }
  }
  return resolve(event);
};
export {
  handle
};
