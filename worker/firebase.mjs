const encoder = new TextEncoder();

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function accessToken(serviceAccount, fetcher = fetch) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(encoder.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claims = base64url(encoder.encode(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })));
  const pem = serviceAccount.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const binary = atob(pem);
  const keyBytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", keyBytes, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, encoder.encode(`${header}.${claims}`));
  const assertion = `${header}.${claims}.${base64url(new Uint8Array(signature))}`;
  const response = await fetcher("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!response.ok) throw new Error("Firebase authentication failed");
  const body = await response.json();
  if (!body.access_token) throw new Error("Firebase token missing");
  return body.access_token;
}

export async function saveSubscriber(env, email, syncState, fetcher = fetch) {
  if (syncState !== "pending" && syncState !== "ready") throw new Error("Invalid subscriber state");
  const serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  if (serviceAccount.project_id !== env.FIREBASE_PROJECT_ID) throw new Error("Firebase project mismatch");
  const token = await accessToken(serviceAccount, fetcher);
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(email));
  const id = [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  const url = `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents/subscribers/${id}`;
  const body = { fields: {
    email: { stringValue: email },
    status: { stringValue: "subscribed" },
    syncState: { stringValue: syncState },
    source: { stringValue: "landing" },
    lastSubmittedAt: { timestampValue: new Date().toISOString() },
    lastConsentAt: { timestampValue: new Date().toISOString() },
    consentVersion: { stringValue: "newsletter-2026-11" },
    segmentId: { stringValue: env.RESEND_SEGMENT_ID },
  } };
  const response = await fetcher(url, {
    method: "PATCH",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Firestore write failed");
}
