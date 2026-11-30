import { addContact } from "./resend.mjs";
import { saveSubscriber } from "./firebase.mjs";
import { verifyTurnstile } from "./turnstile.mjs";
import { verifyAdmin } from "./admin-auth.mjs";

export function normalizeEmail(value) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

function response(data, status, origin) {
  return new Response(JSON.stringify(data), { status, headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, authorization",
    vary: "Origin",
  } });
}

export async function handleRequest(request, env, services = { addContact, saveSubscriber, verifyTurnstile, verifyAdmin }) {
  const origin = request.headers.get("origin");
  const allowed = origin === env.ALLOWED_ORIGIN || (env.DEV_ORIGIN && origin === env.DEV_ORIGIN);
  if (!allowed) return new Response("Forbidden", { status: 403 });
  const path = new URL(request.url).pathname;
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, authorization",
    vary: "Origin",
  } });
  if (path === "/admin/session") {
    if (request.method !== "GET") return response({ error: "method_not_allowed" }, 405, origin);
    const admin = await services.verifyAdmin(request, env);
    return admin ? response({ ok: true, email: admin.email }, 200, origin) : response({ error: "forbidden" }, 403, origin);
  }
  if (path !== "/subscribe") return response({ error: "not_found" }, 404, origin);
  if (request.method !== "POST") return response({ error: "method_not_allowed" }, 405, origin);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return response({ error: "invalid_content_type" }, 415, origin);
  let body;
  try { body = await request.json(); } catch { return response({ error: "invalid_json" }, 400, origin); }
  const email = normalizeEmail(body?.email);
  if (!email) return response({ error: "invalid_email" }, 400, origin);
  if (body?.consent !== true) return response({ error: "consent_required" }, 400, origin);
  try {
    if (!await services.verifyTurnstile(env, body?.turnstileToken)) return response({ error: "verification_failed" }, 400, origin);
    await services.saveSubscriber(env, email, "pending");
    await services.addContact(env, email);
    await services.saveSubscriber(env, email, "ready");
  } catch (error) {
    console.error(error.message);
    return response({ error: "temporarily_unavailable" }, 503, origin);
  }
  return response({ ok: true }, 200, origin);
}

export default { fetch(request, env) { return handleRequest(request, env); } };
