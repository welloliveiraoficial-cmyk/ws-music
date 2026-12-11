// Single guarded service-worker registration wrapper.
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;

function isRefused(): boolean {
  if (!import.meta.env.PROD) return true;
  if (window.self !== window.top) return true;
  const h = window.location.hostname.toLowerCase();
  const label = h.split(".")[0] ?? "";
  const lovableHost = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"].some((d) => h.endsWith(d));
  if (lovableHost && PREVIEW_LABEL.test(label)) return true;
  if (lovableHost && /^project--.+-dev$/.test(label)) return true;
  if (h === "lovableproject.com" || h.endsWith(".lovableproject.com")) return true;
  if (h === "lovableproject-dev.com" || h.endsWith(".lovableproject-dev.com")) return true;
  if (h === "beta.lovable.dev" || h.endsWith(".beta.lovable.dev")) return true;
  if (new URLSearchParams(window.location.search).has("sw") &&
      new URLSearchParams(window.location.search).get("sw") === "off") return true;
  return false;
}

async function unregisterAppSw() {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    regs.filter((r) => (r.active?.scriptURL ?? r.installing?.scriptURL ?? "").endsWith("/sw.js")).map((r) => r.unregister()),
  );
}

export async function registerPwa() {
  if (!("serviceWorker" in navigator)) return;
  try {
    if (isRefused()) {
      await unregisterAppSw();
      return;
    }
    const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    try {
      const cache = await caches.open(`workbox-runtime-${registration.scope}`);
      if (!(await cache.match(location.pathname))) await cache.add(location.pathname);
    } catch {
      /* ignore */
    }
  } catch {
    /* ignore */
  }
}
