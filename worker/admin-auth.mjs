import { decodeProtectedHeader, importX509, jwtVerify } from "jose";

const CERT_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
let certificates;
let certificatesExpireAt = 0;

async function getCertificates(fetcher) {
  if (certificates && Date.now() < certificatesExpireAt) return certificates;
  const response = await fetcher(CERT_URL);
  if (!response.ok) throw new Error("Firebase signing keys unavailable");
  const keys = await response.json();
  if (!keys || typeof keys !== "object" || Array.isArray(keys)) throw new Error("Firebase signing keys invalid");
  const age = Number(response.headers.get("cache-control")?.match(/max-age=(\d+)/)?.[1] ?? 300);
  certificates = keys;
  certificatesExpireAt = Date.now() + Math.max(60, Math.min(age, 3600)) * 1000;
  return keys;
}

export async function verifyAdmin(request, env, fetcher = fetch) {
  const match = request.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/);
  if (!match || !env.ADMIN_UIDS) return null;
  const token = match[1];
  try {
    const { alg, kid } = decodeProtectedHeader(token);
    if (alg !== "RS256" || typeof kid !== "string" || !kid) return null;
    const cert = (await getCertificates(fetcher))[kid];
    if (typeof cert !== "string") return null;
    const key = await importX509(cert, "RS256");
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["RS256"],
      audience: env.FIREBASE_PROJECT_ID,
      issuer: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`,
    });
    const now = Math.floor(Date.now() / 1000);
    if (typeof payload.sub !== "string" || !payload.sub || typeof payload.iat !== "number" || payload.iat > now) return null;
    if (typeof payload.auth_time !== "number" || payload.auth_time > now) return null;
    if (!env.ADMIN_UIDS.split(",").map(uid => uid.trim()).includes(payload.sub)) return null;
    return { uid: payload.sub, email: typeof payload.email === "string" ? payload.email : null };
  } catch {
    return null;
  }
}
