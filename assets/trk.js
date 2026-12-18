/* Anonymous catalog analytics: visit time, searches, cart and share actions.
   No names, phones or IPs are sent; a device gets a random id. Sends to the EPCO Supabase project. */
(() => {
  const EP = "https://phqktyhnxrzacgdlhftt.supabase.co/functions/v1/t";
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const off = navigator.webdriver || ls("kat-notrack") === "1" || !/^https:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (off) { window.trk = () => {}; return; }
  const uid = () => crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
  let dev = ls("kat-did"); const ret = !!dev;
  if (!dev) { dev = uid(); ls("kat-did", dev); }
  const vis = uid(), ua = navigator.userAgent;
  const kind = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobi/i.test(ua)) ? "planshet" : /Mobi|iPhone|iPod|Android/i.test(ua) ? "telefon" : "kompyuter";
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad|iPod/i.test(ua) ? "iOS" : /Windows/i.test(ua) ? "Windows" : /Mac OS/i.test(ua) ? "macOS" : /Linux/i.test(ua) ? "Linux" : "boshqa";
  const P = new URLSearchParams(location.search);
  const src = P.get("src") || P.get("utm_source") || "";
  let ref = "";
  try {
    const h = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : "";
    ref = !h ? "to'g'ridan-to'g'ri" : h === location.hostname ? "" : /(^|\.)t\.me$|telegram/i.test(h) ? "Telegram" : /google\./.test(h) ? "Google" : /yandex\./.test(h) ? "Yandex" : /instagram|facebook/.test(h) ? "Instagram/Facebook" : h;
  } catch (e) {}
  let secs = 0, sent = 0, q = [], started = false;
  // active time only: the tab must be visible
  setInterval(() => { if (!document.hidden) { secs++; if ([15, 60, 180, 600, 1800, 3600].includes(secs) || (q.length && secs - sent >= 30)) send(); } }, 1000);
  function body() {
    const b = {v: vis, d: dev, s: secs, e: q.splice(0, 40)};
    if (!started) Object.assign(b, {r: ret, l: (ls("kat-lang") || "uz"), dev: kind, os, ref, src});
    started = true; sent = secs;
    return JSON.stringify(b);
  }
  function send(beacon) {
    const b = body();
    try {
      if (beacon && navigator.sendBeacon) navigator.sendBeacon(EP, new Blob([b], {type: "text/plain"}));
      else fetch(EP, {method: "POST", body: b, keepalive: true, headers: {"content-type": "text/plain"}}).catch(() => {});
    } catch (e) {}
  }
  window.trk = (type, data) => { q.push([type, data || {}]); if (q.length >= 20) send(); };
  addEventListener("visibilitychange", () => { if (document.hidden) send(true); });
  addEventListener("pagehide", () => send(true));
  setTimeout(() => send(), 1500);
})();
