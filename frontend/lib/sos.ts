// Silent SOS state. Deliberately a plain module variable, not React state:
// it survives Quick Exit (so the calculator SOS number still works the moment
// someone walks in), but a page refresh or closing the tab wipes it, like
// everything else in the app. Nothing is written to the phone.

export const sos = {
  token: null as string | null,
  sosCode: null as string | null,
  // shown back to her on the Silent SOS screen (memory only), so a demo audience can see it
  codeWord: null as string | null,
};

export function setCircle(token: string | null, sosCode: string | null, codeWord?: string | null) {
  sos.token = token;
  sos.sosCode = sosCode;
  if (codeWord !== undefined || !token) sos.codeWord = codeWord ?? null;
}

/** Her location, but ONLY if she already allowed it during setup:
 * a permission pop-up at the moment of danger would give her away. */
export async function quietPosition(): Promise<{ lat: number; lon: number } | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return null;
  try {
    const p = await navigator.permissions?.query({ name: "geolocation" as PermissionName });
    if (p && p.state !== "granted") return null;
  } catch { /* Permissions API missing: geolocation below may still answer silently */ }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => resolve(null),
      // fast over precise: the alert must not wait. A recent position (5 min) is fine.
      { timeout: 2000, maximumAge: 300_000, enableHighAccuracy: false },
    );
  });
}

/** Ask once, during setup, while she is calm and safe. */
export function askLocation(): Promise<boolean> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(false);
    navigator.geolocation.getCurrentPosition(() => resolve(true), () => resolve(false), { timeout: 10_000 });
  });
}

/** Fire the alert. Silent: no UI, keepalive so it still goes out if the page is closed.
 * Returns how many people were texted, or -1 if an alert already went out seconds ago
 * (repeated presses within 15 s send one alert, not many). */
export async function triggerSos(trigger: "tap" | "calculator" | "test"): Promise<number> {
  if (!sos.token) return 0;
  const where = await quietPosition();
  try {
    const res = await fetch("/api/safety/sos", {
      method: "POST",
      keepalive: true,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: sos.token, trigger, ...(where ?? {}) }),
    });
    if (!res.ok) return 0;
    const r = (await res.json()) as { sent?: number; debounced?: boolean };
    return r.debounced ? -1 : r.sent ?? 0;
  } catch {
    return 0;
  }
}
