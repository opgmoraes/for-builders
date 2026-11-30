import test from "node:test";
import assert from "node:assert/strict";
import { verifyTurnstile } from "./turnstile.mjs";

const env = { TURNSTILE_SECRET_KEY: "test-secret" };

test("accepts only a successful token for the site and action", async () => {
  let sent;
  const fetcher = async (_url, options) => {
    sent = JSON.parse(options.body);
    return Response.json({ success: true, hostname: "opgmoraes.github.io", action: "subscribe" });
  };
  assert.equal(await verifyTurnstile(env, "test-token", fetcher), true);
  assert.equal(sent.secret, "test-secret");
  assert.equal(sent.response, "test-token");
});

test("rejects missing token and tokens for another hostname", async () => {
  const fetcher = async () => Response.json({ success: true, hostname: "other.example", action: "subscribe" });
  assert.equal(await verifyTurnstile(env, "", fetcher), false);
  assert.equal(await verifyTurnstile(env, "test-token", fetcher), false);
});
