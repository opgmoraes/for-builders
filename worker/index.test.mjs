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

test("normalizes email and saves only after Resend succeeds", async () => {
  const calls = [];
  const services = {
    verifyTurnstile: async () => true,
    addContact: async (_env, email) => calls.push(["resend", email]),
    saveSubscriber: async (_env, email) => calls.push(["firestore", email]),
  };
  const result = await handleRequest(request({ email: "  USER@Example.COM ", consent: true }), env, services);
  assert.equal(result.status, 200);
  assert.deepEqual(calls, [["resend", "user@example.com"], ["firestore", "user@example.com"]]);
});

test("does not confirm when a provider fails", async () => {
  const services = {
    verifyTurnstile: async () => true,
    addContact: async () => { throw new Error("provider failed"); },
    saveSubscriber: async () => { throw new Error("should not run"); },
  };
  const result = await handleRequest(request({ email: "a@b.com", consent: true }), env, services);
  assert.equal(result.status, 503);
  assert.deepEqual(await result.json(), { error: "temporarily_unavailable" });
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
