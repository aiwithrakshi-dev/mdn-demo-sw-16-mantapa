/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */

const PARTITION_STORAGE_KEY = "mantapa-offline-partition";
const PARTITION_HEADER = "X-Mantapa-Offline-Partition";
const OFFLINE_CALENDAR_PATH = "/__mantapa_offline/calendar";

type SessionIdentity = {
  id?: string | number;
  venueId?: string | number | null;
  role?: string | null;
};

const digest = async (value: string) => {
  if (typeof crypto === "undefined" || !crypto.subtle) return null;
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), byte =>
    byte.toString(16).padStart(2, "0")
  ).join("");
};

export async function getOfflinePartition(identity?: SessionIdentity) {
  if (typeof window === "undefined") return null;
  const token = window.sessionStorage.getItem("mt-token");
  if (!token) return null;
  const stableIdentity =
    identity && identity.id !== undefined
      ? `${identity.id}:${identity.venueId ?? "none"}:${identity.role ?? "unknown"}`
      : null;
  return digest(
    `mantapa-pwa-v2:${stableIdentity ? `identity:${stableIdentity}:session:${token}` : `token:${token}`}`
  );
}

const postToWorker = async (message: Record<string, unknown>) => {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator))
    return;
  try {
    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>(resolve => window.setTimeout(() => resolve(null), 500)),
    ]);
    if (!registration) return;
    registration.active?.postMessage(message);
  } catch {
    // Offline support is best effort; network auth and calendar remain authoritative.
  }
};

export async function syncOfflineSession(identity?: SessionIdentity) {
  if (typeof window === "undefined") return null;
  const partition = await getOfflinePartition(identity);
  const previous = window.sessionStorage.getItem(PARTITION_STORAGE_KEY);
  if (previous && previous !== partition) {
    await postToWorker({ type: "CLEAR_SESSION", partition: previous });
  }
  if (!partition) {
    window.sessionStorage.removeItem(PARTITION_STORAGE_KEY);
    return null;
  }
  window.sessionStorage.setItem(PARTITION_STORAGE_KEY, partition);
  await postToWorker({ type: "SET_SESSION", partition });
  return partition;
}

export async function attachOfflinePartition(headers: Headers) {
  const stored =
    typeof window !== "undefined"
      ? window.sessionStorage.getItem(PARTITION_STORAGE_KEY)
      : null;
  const partition = stored || (await getOfflinePartition());
  if (partition) headers.set(PARTITION_HEADER, partition);
  return partition;
}

export async function clearOfflineSession() {
  if (typeof window === "undefined") return;
  const partition = window.sessionStorage.getItem(PARTITION_STORAGE_KEY);
  if (partition) await postToWorker({ type: "CLEAR_SESSION", partition });
  window.sessionStorage.removeItem(PARTITION_STORAGE_KEY);
  window.localStorage.removeItem("manus-runtime-user-info");
}

export async function readOfflineCalendarSnapshot() {
  const partition = await attachOfflinePartition(new Headers());
  if (!partition)
    throw new Error(
      "Your offline calendar session is unavailable. Sign in while connected first."
    );
  const response = await fetch(
    `${OFFLINE_CALENDAR_PATH}?partition=${encodeURIComponent(partition)}`,
    { cache: "no-store" }
  );
  if (!response.ok)
    throw new Error(
      "No saved calendar snapshot is available. Open the calendar while connected first."
    );
  return response.json();
}
