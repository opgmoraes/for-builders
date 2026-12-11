import { addContact } from "./resend.mjs";
import { saveSubscriber, listCampaigns, saveCampaign } from "./firebase.mjs";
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

export async function handleRequest(request, env, services = { addContact, saveSubscriber, listCampaigns, saveCampaign, verifyTurnstile, verifyAdmin }) {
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
  if (path === "/admin/campaigns") {
    if (request.method !== "GET" && request.method !== "POST") return response({ error: "method_not_allowed" }, 405, origin);
    const admin = await services.verifyAdmin(request, env);
    if (!admin) return response({ error: "forbidden" }, 403, origin);
    try {
      if (request.method === "GET") return response({ campaigns: await services.listCampaigns(env) }, 200, origin);
      let body;
      try { body = await request.json(); } catch { return response({ error: "invalid_json" }, 400, origin); }
      const { id, ...campaign } = body || {};
      const validation = validateCampaign(campaign);
      if (validation) return response({ error: validation }, 400, origin);
      const saved = await services.saveCampaign(env, { ...campaign, updatedAt: new Date().toISOString() }, id);
      return response({ ok: true, campaign: saved }, 200, origin);
    } catch (error) {
      console.error(error.message);
      return response({ error: "temporarily_unavailable" }, 503, origin);
    }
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

function validateCampaign(campaign) {
  const required = ["brand", "product", "copy", "targetUrl", "startDate", "endDate"];
  if (required.some(field => typeof campaign[field] !== "string" || !campaign[field].trim())) return "required_fields_missing";
  try { if (!/^https?:$/.test(new URL(campaign.targetUrl).protocol)) return "invalid_target_url"; } catch { return "invalid_target_url"; }
  if (campaign.imageUrl) { try { if (new URL(campaign.imageUrl).protocol !== "https:") return "invalid_image_url"; } catch { return "invalid_image_url"; } }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(campaign.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(campaign.endDate) || campaign.endDate < campaign.startDate) return "invalid_date_range";
  if (!Array.isArray(campaign.channels) || !campaign.channels.length || campaign.channels.some(item => !["email", "x", "substack"].includes(item))) return "invalid_channels";
  if (!campaign.placements || campaign.channels.some(channel => !["opening", "middle", "dedicated", "footer"].includes(campaign.placements[channel]))) return "invalid_placements";
  if (!["draft", "approved", "paused", "completed"].includes(campaign.status)) return "invalid_status";
  return null;
}

export default { fetch(request, env) { return handleRequest(request, env); } };
