/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
/** Draft request identities are not payment records. Successful records live only in the database. */
const pending = new Map<string, string>();
const moneyCall =
  /\/(?:payments|payment|documents|refunds|ledger|settlement|reverse|verify)(?:\/|$)/;
export async function prepareMoneyRequest(
  path: string,
  options: RequestInit | undefined,
  headers: Headers
) {
  if (
    options?.method?.toUpperCase() !== "POST" ||
    !moneyCall.test(path) ||
    headers.has("Idempotency-Key")
  )
    return null;
  let payload = String(options.body ?? "");
  try {
    const body = JSON.parse(payload);
    delete body.idempotencyKey;
    payload = JSON.stringify(body);
  } catch {
    /* Non-JSON bodies retain their exact identity. */
  }
  const session = window.sessionStorage.getItem("mt-token") ?? "private-portal";
  const bytes = await window.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${session}\n${path}\n${payload}`)
  );
  const fingerprint = `mt-pending-money:${Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, "0")).join("")}`;
  let key = pending.get(fingerprint);
  try {
    key ??= window.sessionStorage.getItem(fingerprint) ?? undefined;
  } catch {
    /* In-memory fallback for blocked storage. */
  }
  key ??= window.crypto.randomUUID();
  pending.set(fingerprint, key);
  try {
    window.sessionStorage.setItem(fingerprint, key);
  } catch {
    /* In-memory fallback. */
  }
  headers.set("Idempotency-Key", key);
  return fingerprint;
}
export function completeMoneyRequest(fingerprint: string | null) {
  if (!fingerprint) return;
  pending.delete(fingerprint);
  try {
    window.sessionStorage.removeItem(fingerprint);
  } catch {
    /* Storage may be unavailable. */
  }
}
