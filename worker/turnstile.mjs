export async function verifyTurnstile(env, token, fetcher = fetch) {
  if (!env.TURNSTILE_SECRET_KEY || typeof token !== "string" || !token || token.length > 2048) return false;
  const response = await fetcher("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token }),
  });
  if (!response.ok) throw new Error("Turnstile unavailable");
  const result = await response.json();
  return result.success === true && result.hostname === "opgmoraes.github.io" && result.action === "subscribe";
}
