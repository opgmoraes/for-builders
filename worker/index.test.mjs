import test from "node:test";
import assert from "node:assert/strict";
import { handleRequest } from "./index.mjs";

const env = { ALLOWED_ORIGIN: "https://opgmoraes.github.io" };
const origin = env.ALLOWED_ORIGIN;
const request = (body, method = "POST", from = origin) => new Request("https://worker.example/subscribe", {
  method,
  headers: { origin: from, "content-type": "application/json" },
  body: method === "POST" ? JSON.stringify(body) : undefined,
});

test("preflight allows the published site", async () => {
  const result = await handleRequest(request(null, "OPTIONS"), env);
  assert.equal(result.status, 204);
  assert.equal(result.headers.get("access-control-allow-origin"), origin);
});

test("rejects other origins before touching services", async () => {
  const result = await handleRequest(request({ email: "a@b.com", consent: true }, "POST", "https://other.example"), env);
  assert.equal(result.status, 403);
});

test("validates email and consent", async () => {
  const invalid = await handleRequest(request({ email: "bad", consent: true }), env);
  const missingConsent = await handleRequest(request({ email: "a@b.com" }), env);
  assert.equal(invalid.status, 400);
  assert.equal(missingConsent.status, 400);
});

test("normalizes email and records pending before Resend, then ready", async () => {
  const calls = [];
  const services = {
    verifyTurnstile: async () => true,
    addContact: async (_env, email) => calls.push(["resend", email]),
    saveSubscriber: async (_env, email, state) => calls.push(["firestore", email, state]),
  };
  const result = await handleRequest(request({ email: "  USER@Example.COM ", consent: true }), env, services);
  assert.equal(result.status, 200);
  assert.deepEqual(calls, [["firestore", "user@example.com", "pending"], ["resend", "user@example.com"], ["firestore", "user@example.com", "ready"]]);
});

test("leaves a pending record and does not confirm when Resend fails", async () => {
  const calls = [];
  const services = {
    verifyTurnstile: async () => true,
    addContact: async () => { throw new Error("provider failed"); },
    saveSubscriber: async (_env, _email, state) => calls.push(state),
  };
  const result = await handleRequest(request({ email: "a@b.com", consent: true }), env, services);
  assert.equal(result.status, 503);
  assert.deepEqual(await result.json(), { error: "temporarily_unavailable" });
  assert.deepEqual(calls, ["pending"]);
});

test("does not contact Resend when the pending Firestore write fails", async () => {
  const services = {
    verifyTurnstile: async () => true,
    addContact: async () => { throw new Error("should not run"); },
    saveSubscriber: async () => { throw new Error("Firestore unavailable"); },
  };
  const result = await handleRequest(request({ email: "a@b.com", consent: true }), env, services);
  assert.equal(result.status, 503);
});

test("does not confirm when final Firestore write fails", async () => {
  const calls = [];
  const services = {
    verifyTurnstile: async () => true,
    addContact: async () => calls.push("resend"),
    saveSubscriber: async (_env, _email, state) => {
      calls.push(state);
      if (state === "ready") throw new Error("Firestore unavailable");
    },
  };
  const result = await handleRequest(request({ email: "a@b.com", consent: true }), env, services);
  assert.equal(result.status, 503);
  assert.deepEqual(calls, ["pending", "resend", "ready"]);
});

test("rejects missing verification without contacting providers", async () => {
  const services = {
    verifyTurnstile: async () => false,
    addContact: async () => { throw new Error("should not run"); },
    saveSubscriber: async () => { throw new Error("should not run"); },
  };
  const result = await handleRequest(request({ email: "a@b.com", consent: true }), env, services);
  assert.equal(result.status, 400);
  assert.deepEqual(await result.json(), { error: "verification_failed" });
});

test("admin route denies access until an allowed UID is configured", async () => {
  const adminRequest = new Request("https://worker.example/admin/session", { headers: { origin } });
  const result = await handleRequest(adminRequest, env);
  assert.equal(result.status, 403);
  assert.equal(result.headers.get("access-control-allow-origin"), origin);
});

test("admin route returns the verified account", async () => {
  const adminRequest = new Request("https://worker.example/admin/session", { headers: { origin } });
  const services = { verifyAdmin: async () => ({ uid: "owner", email: "owner@example.com" }) };
  const result = await handleRequest(adminRequest, env, services);
  assert.deepEqual(await result.json(), { ok: true, email: "owner@example.com" });
});

test("campaigns reject unauthenticated reads and writes", async () => {
  const services = { verifyAdmin: async () => null, listCampaigns: async () => { throw new Error("should not read"); }, saveCampaign: async () => { throw new Error("should not write"); } };
  for (const method of ["GET", "POST"]) {
    const result = await handleRequest(new Request("https://worker.example/admin/campaigns", { method, headers: { origin } }), env, services);
    assert.equal(result.status, 403);
  }
});

test("campaigns list and save valid drafts for an administrator", async () => {
  const draft = { brand: "Marca", product: "Produto", copy: "Texto aprovado", imageUrl: "", targetUrl: "https://example.com", startDate: "2026-12-12", endDate: "2026-12-13", channels: ["email"], placements: { email: "footer" }, status: "draft" };
  const services = { verifyAdmin: async () => ({ uid: "owner" }), listCampaigns: async () => [draft], saveCampaign: async (_env, campaign) => campaign };
  const headers = { origin, "content-type": "application/json" };
  const listed = await handleRequest(new Request("https://worker.example/admin/campaigns", { headers }), env, services);
  assert.equal(listed.status, 200);
  assert.equal((await listed.json()).campaigns[0].brand, "Marca");
  const saved = await handleRequest(new Request("https://worker.example/admin/campaigns", { method: "POST", headers, body: JSON.stringify(draft) }), env, services);
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).campaign.status, "draft");
});

test("campaigns reject invalid periods before writing", async () => {
  const services = { verifyAdmin: async () => ({ uid: "owner" }), saveCampaign: async () => { throw new Error("should not write"); } };
  const result = await handleRequest(new Request("https://worker.example/admin/campaigns", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ brand: "Marca", product: "Produto", copy: "Texto", targetUrl: "https://example.com", startDate: "2026-12-13", endDate: "2026-12-12", channels: ["email"], placements: { email: "footer" }, status: "draft" }) }), env, services);
  assert.equal(result.status, 400);
  assert.deepEqual(await result.json(), { error: "invalid_date_range" });
});

test("campaign update keeps its document ID and saves the new state", async () => {
  const calls = [];
  const campaign = { id: "campaign-123", brand: "Marca", product: "Produto", copy: "Texto", imageUrl: "", targetUrl: "https://example.com", startDate: "2026-12-12", endDate: "2026-12-19", channels: ["email"], placements: { email: "footer" }, status: "paused" };
  const services = { verifyAdmin: async () => ({ uid: "owner" }), saveCampaign: async (_env, data, id) => { calls.push({ data, id }); return data; } };
  const result = await handleRequest(new Request("https://worker.example/admin/campaigns", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(campaign) }), env, services);
  assert.equal(result.status, 200);
  assert.equal(calls[0].id, "campaign-123");
  assert.equal(calls[0].data.status, "paused");
  assert.equal("id" in calls[0].data, false);
});
