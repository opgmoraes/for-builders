export async function addContact(env, email, fetcher = fetch) {
  const headers = { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" };
  const response = await fetcher("https://api.resend.com/contacts", {
    method: "POST", headers,
    body: JSON.stringify({ email, unsubscribed: false }),
  });
  if (!response.ok && response.status !== 409) throw new Error("Resend contact creation failed");
  const segment = await fetcher(`https://api.resend.com/contacts/${encodeURIComponent(email)}/segments/${env.RESEND_SEGMENT_ID}`, {
    method: "POST", headers,
  });
  if (!segment.ok && segment.status !== 409) throw new Error("Resend segment assignment failed");
}
