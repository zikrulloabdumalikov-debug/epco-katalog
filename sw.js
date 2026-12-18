/* EPCO katalog: works offline with the last prices seen; fresh prices whenever online. Admin page is never cached. */
const V = "epco-v1";
const CORE = ["/", "/index.html", "/products.json", "/assets/base.css?v=20261207e", "/img/logo.png", "/img/icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE).catch(() => {}))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
const put = (req, res) => { if (res && res.ok && (res.type === "basic" || res.type === "cors")) { const c = res.clone(); caches.open(V).then(x => x.put(req, c)); } return res; };
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  const same = u.origin === location.origin, font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!same && !font) return;                                   // analytics, GitHub, CDNs: straight to network
  if (same && (/admin|prices-log|\/functions\//.test(u.pathname))) return;
  // pages and prices: network first, fall back to the last copy when offline
  if (r.mode === "navigate" || u.pathname.endsWith(".json") || u.pathname === "/") {
    e.respondWith(fetch(r).then(res => put(r, res)).catch(() => caches.match(r, {ignoreSearch: r.mode === "navigate"}).then(m => m || caches.match("/index.html"))));
    return;
  }
  // pictures, styles, scripts, fonts: show cached at once, refresh in the background
  e.respondWith(caches.match(r).then(m => { const net = fetch(r).then(res => put(r, res)).catch(() => m); return m || net; }));
});
