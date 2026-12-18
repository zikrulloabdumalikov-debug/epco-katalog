/* Admin "Analitika": three levels over the same data.
   Rahbar = what happened and what to do; Batafsil = every list, sortable and exportable;
   Tahlilchi = segments, cohorts, heatmap, timing, metric explorer.
   Data comes from the EPCO Supabase function; access is checked there with the admin's GitHub token. */
(() => {
  const EP = "https://phqktyhnxrzacgdlhftt.supabase.co/functions/v1/s";
  const TZ = 5 * 3600e3; // Tashkent, UTC+5 all year
  const $ = s => document.querySelector(s), root = $("#p-an");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const nf = n => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const usd = n => { n = Math.round((n || 0) * 100) / 100; const d = n % 1 ? 2 : 0; return "$" + n.toLocaleString("en-US", {minimumFractionDigits: d, maximumFractionDigits: d}).replace(/,/g, " "); };
  const pc = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
  const pcs = (a, b) => b ? pc(a, b) + "%" : "—";
  const dur = s => { s = Math.round(s || 0); if (s < 60) return s + " s"; if (s < 3600) return Math.floor(s / 60) + " daq" + (s % 60 ? " " + s % 60 + " s" : ""); return Math.floor(s / 3600) + " soat " + Math.floor(s % 3600 / 60) + " daq"; };
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const tok = () => { try { return (JSON.parse(localStorage.getItem("kat-gh") || "{}").token) || ""; } catch (e) { return ""; } };
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };

  // the admin's own visits are not counted unless switched on
  if (ls("kat-notrack") === null) ls("kat-notrack", "1");

  /* ---------- dates (Tashkent wall time) ---------- */
  const tkNow = () => new Date(Date.now() + TZ);
  const day0 = (y, m, d) => new Date(Date.UTC(y, m, d) - TZ);
  const ymd = d => new Date(+d + TZ).toISOString().slice(0, 10);
  const fromYmd = s => { const [y, m, d] = s.split("-").map(Number); return day0(y, m - 1, d); };
  const MON = ["yan", "fev", "mar", "apr", "may", "iyun", "iyul", "avg", "sen", "okt", "noy", "dek"];
  const WD = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"], WDF = ["dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba", "yakshanba"];
  const dlab = d => `${d.getUTCDate()}-${MON[d.getUTCMonth()]}`;
  function preset(k) {
    const n = tkNow(), y = n.getUTCFullYear(), m = n.getUTCMonth(), d = n.getUTCDate(), today = day0(y, m, d), tom = day0(y, m, d + 1);
    return {today: [today, tom], yday: [day0(y, m, d - 1), today], "7": [day0(y, m, d - 6), tom], "30": [day0(y, m, d - 29), tom], "90": [day0(y, m, d - 89), tom],
      month: [day0(y, m, 1), tom], pmonth: [day0(y, m - 1, 1), day0(y, m, 1)], year: [day0(y, 0, 1), tom], all: [day0(2026, 11, 1), tom]}[k];
  }
  const PRESETS = [["today", "Bugun"], ["yday", "Kecha"], ["7", "7 kun"], ["30", "30 kun"], ["90", "90 kun"], ["month", "Shu oy"], ["pmonth", "O'tgan oy"], ["year", "Shu yil"], ["all", "Hammasi"]];
  const VIEWS = [["boss", "Rahbar", "xulosa va tavsiyalar"], ["list", "Batafsil", "har bir ro'yxat, saralash, Excel"], ["deep", "Tahlilchi", "segment, kogorta, vaqt"]];
  const st = {p: ls("kat-an-p") || "7", view: ls("kat-an-v") || "boss", sub: "prod", from: null, to: null, D: null, sort: {}, q: {}, seg: "source", met: "v", vf: "all"};

  /* ---------- product prices (for cart value) ---------- */
  let PRICE = new Map(), NAMES = new Map();
  fetch("products.json?an=" + Date.now()).then(r => r.json()).then(j => {
    for (const p of j.products || []) {
      NAMES.set(p.id, `${p.brand} ${typeof p.name === "object" ? p.name.uz || "" : p.name}${p.line ? " " + p.line : ""}`);
      (p.v || []).forEach(v => PRICE.set(p.id + "|" + v.size, v.perL ? v.price * (v.litres || 1) : v.price));
    }
    if (st.D) draw();
  }).catch(() => {});
  const pval = p => Object.entries(p.sizes || {}).reduce((a, [s, q]) => a + (PRICE.get(p.id + "|" + s) || 0) * q, 0);
  const pname = p => NAMES.get(p.id) || p.name || p.id;

  /* ---------- skeleton ---------- */
  root.innerHTML = `
    <div class="an-top">
      <div class="an-views" id="anViews" role="tablist">${VIEWS.map(([k, t, s]) => `<button type="button" role="tab" data-v="${k}"><b>${t}</b><span>${s}</span></button>`).join("")}</div>
      <div class="an-when">
        <div class="an-pre" id="anPre">${PRESETS.map(([k, t]) => `<button type="button" data-p="${k}">${t}</button>`).join("")}</div>
        <div class="an-cus">
          <input type="date" id="anFrom" aria-label="Boshlanish sanasi"><span>—</span><input type="date" id="anTo" aria-label="Tugash sanasi">
          <button class="btn" type="button" id="anGo">Ko'rsatish</button>
          <button class="btn" type="button" id="anRe" title="Yangilash" aria-label="Yangilash"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg></button>
          <button class="btn" type="button" id="anCsv" title="Barcha harakatlarni Excel (CSV) faylga yuklab olish">Excel</button>
        </div>
      </div>
      <p class="an-rng" id="anRng"></p>
    </div>
    <div id="anBody"><div class="an-empty">Yuklanmoqda…</div></div>
    <label class="an-me"><input type="checkbox" id="anMe"> Shu qurilmadagi mening tashriflarim ham hisoblansin</label>
    <p class="an-src">Hudud IP manzil bo'yicha taxminan aniqlanadi (mobil internet ko'pincha Toshkent bo'lib ko'rinadi); IP saqlanmaydi. <a href="https://db-ip.com" target="_blank" rel="noopener">IP Geolocation by DB-IP</a></p>`;

  $("#anMe").checked = ls("kat-notrack") !== "1";
  $("#anMe").addEventListener("change", e => ls("kat-notrack", e.target.checked ? "0" : "1"));
  $("#anViews").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (!b) return; st.view = b.dataset.v; ls("kat-an-v", st.view); viewsUI(); if (st.D) draw(); });
  $("#anPre").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (b) { st.p = b.dataset.p; ls("kat-an-p", st.p); [st.from, st.to] = preset(st.p); load(); } });
  $("#anGo").addEventListener("click", () => {
    const a = $("#anFrom").value, b = $("#anTo").value; if (!a || !b) return;
    let f = fromYmd(a), t = new Date(+fromYmd(b) + 86400e3); if (t <= f) [f, t] = [new Date(+t - 86400e3), new Date(+f + 86400e3)];
    st.p = ""; st.from = f; st.to = t; load();
  });
  $("#anRe").addEventListener("click", () => { if (st.p) [st.from, st.to] = preset(st.p); load(); });
  $("#anCsv").addEventListener("click", exportAll);
  const viewsUI = () => document.querySelectorAll("#anViews [data-v]").forEach(b => { b.classList.toggle("on", b.dataset.v === st.view); b.setAttribute("aria-selected", b.dataset.v === st.view); });
  viewsUI();

  const span = () => { const a = new Date(+st.from + TZ), b = new Date(+st.to - 1 + TZ), f = d => `${dlab(d)} ${d.getUTCFullYear()}`; return ymd(st.from) === ymd(new Date(+st.to - 1)) ? f(a) : `${f(a)} — ${f(b)}`; };
  const prevSpan = () => { const len = +st.to - +st.from, a = new Date(+st.from - len + TZ), b = new Date(+st.from - 1 + TZ); return len <= 86400e3 ? dlab(a) : `${dlab(a)} — ${dlab(b)}`; };

  const api = (q) => fetch(`${EP}?from=${encodeURIComponent(st.from.toISOString())}&to=${encodeURIComponent(st.to.toISOString())}${q || ""}`, {headers: {Authorization: "Bearer " + tok()}})
    .then(async r => { if (r.status === 401) throw new Error("Token analitikaga ruxsat bermadi. GitHub ulanish bo'limida tokenni tekshiring."); if (!r.ok) throw new Error("Server xatosi: " + r.status); return r.json(); });

  async function load() {
    document.querySelectorAll("#anPre button").forEach(b => b.classList.toggle("on", b.dataset.p === st.p));
    $("#anFrom").value = ymd(st.from); $("#anTo").value = ymd(new Date(+st.to - 1));
    $("#anRng").innerHTML = `<b>${span()}</b> <span>solishtiriladi: ${prevSpan()}</span>`;
    if (!tok()) { $("#anBody").innerHTML = `<div class="an-empty"><b>Analitikani ko'rish uchun GitHub token kerak.</b><br>Bu narxlarni saqlashda ishlatiladigan o'sha token. Uni shu qurilmada bir marta kiriting.<br><br><button class="btn btn-ink" type="button" onclick="document.querySelector('.tab[data-t=gh]').click()">GitHub ulanishga o'tish</button></div>`; return; }
    root.classList.add("an-busy");
    try { st.D = await api(); draw(); }
    catch (e) { $("#anBody").innerHTML = `<div class="an-empty"><b>Ma'lumot olinmadi.</b><br>${esc(/fetch|network/i.test(e.message) ? "Internet aloqasini tekshiring." : e.message)}</div>`; }
    finally { root.classList.remove("an-busy"); }
  }

  /* ---------- small drawing helpers ---------- */
  const dl = (a, b, inv) => {
    if (!b && !a) return `<i class="d0">o'zgarishsiz</i>`;
    if (!b) return `<i class="dup">yangi</i>`;
    const p = Math.round((a - b) / b * 100), good = inv ? p < 0 : p > 0;
    return p === 0 ? `<i class="d0">0%</i>` : `<i class="${good ? "dup" : "ddn"}">${p > 0 ? "+" : "−"}${Math.abs(p)}%</i>`;
  };
  function spark(vals, cls = "") {
    if (!vals.length) return "";
    const W = 160, H = 40, max = Math.max(1, ...vals), n = vals.length;
    const pts = vals.map((v, i) => `${n === 1 ? W / 2 : i / (n - 1) * W},${H - 3 - v / max * (H - 6)}`).join(" ");
    return `<svg class="sp ${cls}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" vector-effect="non-scaling-stroke"/></svg>`;
  }
  const tLab = (t, hourly) => { const d = new Date(t + ":00Z"); return hourly ? `${d.getUTCHours()}:00` : dlab(d); };
  function lineChart(S, P, key, hourly, fmt = nf) {
    const W = 1000, H = 280, pl = 52, pb = 30, pt = 14, n = S.length;
    if (!n) return "";
    const vs = S.map(s => +s[key] || 0), ps = (P || []).map(s => +s[key] || 0);
    const raw = Math.max(1, ...vs, ...ps), step = Math.pow(10, Math.floor(Math.log10(raw))), top = Math.ceil(raw / step) * step;
    const x = i => pl + (n === 1 ? (W - pl) / 2 : i / (n - 1) * (W - pl - 34)), y = v => pt + (H - pt - pb) * (1 - v / top);
    let g = "";
    for (let i = 0; i <= 4; i++) { const v = top / 4 * i; g += `<line x1="${pl}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${pl - 8}" y="${y(v) + 4}" class="ax" text-anchor="end">${fmt(v)}</text>`; }
    const every = Math.max(1, Math.ceil(n / (hourly ? 12 : 10)));
    S.forEach((s, i) => { if (i % every === 0) g += `<text x="${x(i)}" y="${H - 8}" class="ax" text-anchor="middle">${tLab(s.t, hourly)}</text>`; });
    if (ps.length) g += `<polyline class="lp" points="${ps.slice(0, n).map((v, i) => `${x(i)},${y(v)}`).join(" ")}"/>`;
    g += `<polygon class="la" points="${x(0)},${y(0)} ${vs.map((v, i) => `${x(i)},${y(v)}`).join(" ")} ${x(n - 1)},${y(0)}"/><polyline class="ln" points="${vs.map((v, i) => `${x(i)},${y(v)}`).join(" ")}"/>`;
    const bw = (W - pl) / n;
    S.forEach((s, i) => { g += `<g class="hv"><title>${tLab(s.t, hourly)}: ${fmt(vs[i])}${ps.length ? ` · oldingi davr: ${fmt(ps[i] || 0)}` : ""}</title><rect x="${x(i) - bw / 2}" y="${pt}" width="${bw}" height="${H - pt - pb}"/><circle cx="${x(i)}" cy="${y(vs[i])}" r="4"/></g>`; });
    return `<svg viewBox="0 0 ${W} ${H}" class="ch" role="img">${g}</svg>`;
  }
  function bars(vals, labels, opt = {}) {
    const max = Math.max(1, ...vals), tot = vals.reduce((a, b) => a + b, 0);
    return `<div class="hb${opt.cls ? " " + opt.cls : ""}">${vals.map((v, i) => `<div class="hb-i" title="${esc(labels[i])}: ${nf(v)} (${pcs(v, tot)})">${opt.vals ? `<b>${nf(v)}</b>` : ""}<i style="height:${v / max * 100}%"></i><span>${labels[i]}</span></div>`).join("")}</div>`;
  }
  // sortable, searchable table; cols: [key, label, fmt, {num, bar, val, tip}]
  function table(id, cols, rows, opt = {}) {
    const s = st.sort[id] || {k: opt.sort || cols[1][0], d: -1}, q = (st.q[id] || "").toLowerCase();
    let R = rows.filter(r => !q || cols.some(c => String(c[2] ? c[2](r) : r[c[0]]).toLowerCase().includes(q)));
    const val = r => { const c = cols.find(c => c[0] === s.k); const v = c && c[3] && c[3].val ? c[3].val(r) : r[s.k]; return v ?? ""; };
    R = R.slice().sort((a, b) => { const x = val(a), y = val(b); return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * s.d; });
    const barK = cols.find(c => c[3] && c[3].bar), bv = r => +(barK[3].val ? barK[3].val(r) : r[barK[0]]) || 0, max = barK ? Math.max(1, ...R.map(bv)) : 1;
    const lim = st.q[id + ":all"] ? R.length : (opt.limit || 25);
    const head = `<tr>${cols.map(c => `<th data-sort="${id}:${c[0]}" class="${c[3] && c[3].num ? "n" : ""}${s.k === c[0] ? " on" : ""}" ${c[3] && c[3].tip ? `title="${esc(c[3].tip)}"` : ""}>${c[1]}${s.k === c[0] ? (s.d > 0 ? " ↑" : " ↓") : ""}</th>`).join("")}</tr>`;
    const body = R.length ? R.slice(0, lim).map(r => `<tr>${cols.map((c, i) => `<td class="${c[3] && c[3].num ? "n" : ""}${i === 0 ? " nm" : ""}">${c[2] ? c[2](r) : esc(r[c[0]])}${i === 0 && barK ? `<i class="br" style="width:${bv(r) / max * 100}%"></i>` : ""}</td>`).join("")}</tr>`).join("")
      : `<tr><td colspan="${cols.length}" class="none">${opt.empty || "Bu davrda ma'lumot yo'q"}</td></tr>`;
    return `<div class="tb">
      ${opt.search !== false ? `<div class="tb-bar"><input type="search" data-tq="${id}" value="${esc(st.q[id] || "")}" placeholder="Jadvaldan qidirish…"><span>${nf(R.length)} qator</span><button type="button" class="lnk" data-csv="${id}">CSV yuklab olish</button></div>` : ""}
      <div class="tb-w"><table data-t="${id}"><thead>${head}</thead><tbody>${body}</tbody></table></div>
      ${R.length > lim ? `<button type="button" class="more" data-all="${id}">Yana ${nf(R.length - lim)} qatorni ko'rsatish</button>` : ""}</div>`;
  }
  const TABLES = {}; // id -> {cols, rows} for CSV
  const T = (id, cols, rows, opt) => { TABLES[id] = {cols, rows}; return table(id, cols, rows, opt); };

  /* ---------- labels ---------- */
  const ACT = {search: "Qidirdi", add: "Savatga qo'shdi", analog: "Analoglarini ochdi", zoom: "Rasmni kattalashtirdi", inv: "Nakladnoy tuzdi", inv_pdf: "Nakladnoy PDF yukladi", inv_tg: "Nakladnoyni Telegramga yubordi", cat_pdf: "Katalog PDF yukladi", share: "Katalog havolasini ulashdi", lang: "Tilni almashtirdi", cur: "Valyutani almashtirdi", view: "Bo'limni almashtirdi", filter: "Filtr tanladi", req: "Yo'q mahsulotni so'radi", pwa: "Katalogni telefonga o'rnatdi"};
  const actTxt = (t, d) => t === "search" ? `«${esc(d.q)}» — ${d.r === 0 ? `<b class="red">topilmadi</b>` : nf(d.r) + " ta natija"}` : t === "add" ? `${esc(NAMES.get(d.id) || d.n || d.id)} ${esc(d.s || "")} × ${nf(d.q || 1)}${d.box ? " (karobka)" : ""}` : t === "analog" || t === "zoom" ? esc(NAMES.get(d.id) || d.n || d.id) : t === "inv" ? `${usd(d.sum)}, ${nf(d.n)} xil, ${nf(d.pcs)} dona` : t === "inv_pdf" || t === "inv_tg" ? usd(d.sum) : t === "view" ? (d.v === "eol" ? "liniyadan chiqadigan" : "asosiy katalog") : t === "filter" ? `${esc(d.k)}: ${esc(d.v)}` : t === "req" ? `«${esc(d.q)}»` : esc(d.v || "");
  const DIM = {source: "Qayerdan keldi", dev: "Qurilma", os: "Operatsion tizim", lang: "Til", region: "Viloyat", ret: "Yangi / qaytgan", search: "Qidiruvdan foydalandimi"};
  const FK = {brand: "Brend", cat: "Turkum", car: "Mashina", visc: "Qovushqoqlik"};
  const CAT = {car: "Yengil avto moylari", diesel: "Dizel moylari", trans: "Transmissiya va ATF", moto: "Mototsikl moylari", filter: "Filtrlar", anti: "Antifrizlar", ind: "Sanoat moylari", chem: "Avtokimyo", all: "Hammasi"};
  const segK = (dim, k) => dim === "lang" ? ({uz: "O'zbekcha", ru: "Ruscha"}[k] || k) : dim === "region" && k === "Aniqlanmagan" ? "Aniqlanmagan / chet el" : k;

  /* ---------- derived numbers ---------- */
  function derive(D) {
    const N = D.now, P = D.prev, F = D.funnel;
    const conv = pc(N.inv, N.visits), pconv = pc(P.inv, P.visits);
    const prods = (D.products || []).map(p => ({...p, name: pname(p), val: pval(p), cr: p.vis ? Math.round(p.inv / p.vis * 100) : 0}));
    const seg = dim => (D.segments || []).filter(s => s.dim === dim).sort((a, b) => b.n - a.n);
    const heat = Array.from({length: 7}, () => Array(24).fill(0)); (D.heat || []).forEach(([d, h, n]) => heat[d - 1][h] = n);
    const byH = Array(24).fill(0), byD = Array(7).fill(0); heat.forEach((r, d) => r.forEach((n, h) => { byH[h] += n; byD[d] += n; }));
    return {N, P, F, conv, pconv, prods, seg, heat, byH, byD};
  }

  /* ---------- Rahbar ---------- */
  function insights(D, X) {
    const {N, P, prods, seg, byH, byD} = X, out = [];
    const add = (tone, title, text, act) => out.push({tone, title, text, act});
    if (!N.visits) { add("info", "Bu davrda tashrif bo'lmadi", "Katalog havolasini mijozlar guruhlariga qayta yuboring yoki plakatlardagi QR kod ishlayotganini tekshiring."); return out; }
    if (P.visits) {
      const p = Math.round((N.visits - P.visits) / P.visits * 100);
      if (p <= -15) add("bad", `Tashriflar ${Math.abs(p)}% kamaydi`, `${nf(P.visits)} → ${nf(N.visits)}. Odatda bu Telegram'da yangi xabar chiqmaganida bo'ladi.`, "Yangi narxlar yoki aksiya haqida Telegram guruhlarga xabar joylang.");
      else if (p >= 15) add("good", `Tashriflar ${p}% oshdi`, `${nf(P.visits)} → ${nf(N.visits)}.`, "Qaysi manbadan oshganini «Tahlilchi → Segmentlar»da ko'ring va shu kanalni kuchaytiring.");
    }
    if (N.inv && X.pconv && Math.abs(X.conv - X.pconv) >= 1) add(X.conv > X.pconv ? "good" : "bad", `Nakladnoyga o'tish ${X.conv > X.pconv ? "yaxshilandi" : "pasaydi"}: ${X.conv}%`, `Oldingi davrda ${X.pconv}% edi. Ya'ni har 100 tashrifdan ${Math.round(X.conv)} tasi nakladnoy tuzmoqda.`, X.conv < X.pconv ? "Narxlar o'zgarganmi, tekshiring: mijoz qarab chiqib ketyapti." : "");
    const zero = missRows(D).filter(m => m.st !== "hide" && m.st !== "done").slice(0, 4);
    if (zero.length) add("bad", `Mijozlar katalogda yo'q narsani qidirmoqda`, zero.map(z => `«${esc(z.q)}» — ${z.req ? `<b>${nf(z.req)} ta so'rov</b>, ` : ""}${nf(z.dev)} kishi`).join(", ") + ".", "To'liq ro'yxat: «Batafsil → Yo'q mahsulotlar». Omborga olib keling yoki mahsulot nomiga mijoz yozadigan so'zni qo'shing.");
    priceInsights(add);
    const leak = prods.filter(p => p.vis >= 3 && p.inv / p.vis < .3).sort((a, b) => b.vis - a.vis)[0];
    if (leak) add("bad", `${esc(leak.name)}: savatga qo'shishadi, lekin nakladnoyga yetmaydi`, `${nf(leak.vis)} ta tashrifda savatga qo'shildi, nakladnoyga faqat ${nf(leak.inv)} tasida o'tdi.`, "Narxini raqobatchilar bilan solishtiring yoki karobka bo'yicha chegirma qo'ying.");
    const star = prods.slice().sort((a, b) => b.val - a.val || b.vis - a.vis)[0];
    if (star && star.vis) add("good", `Eng ko'p talab: ${esc(star.name)}`, `${nf(star.vis)} ta tashrifda savatga qo'shildi, ${nf(star.q)} dona${star.val ? `, ${usd(star.val)} qiymatida` : ""}.`, "Omborda yetarli zaxira borligini tekshiring.");
    const ana = prods.slice().sort((a, b) => b.an - a.an)[0];
    if (ana && ana.an >= 3) add("info", `Analogi ko'p so'ralmoqda: ${esc(ana.name)}`, `${nf(ana.an)} marta «Analoglar» ochildi — mijoz arzonroq yoki mavjud o'rinbosar qidiryapti.`, "Bu mahsulot narxi yoki mavjudligini ko'rib chiqing.");
    const hMax = byH.indexOf(Math.max(...byH)), dMax = byD.indexOf(Math.max(...byD));
    if (N.visits >= 10) add("info", `Eng faol vaqt: ${WDF[dMax]}, soat ${hMax}:00 atrofida`, `Shu vaqtda ustalar katalogni eng ko'p ochadi.`, `Narx yangilanishi va aksiyalarni Telegram'ga ${WDF[dMax]} kuni soat ${Math.max(7, hMax - 1)}:00 da joylang.`);
    const src = seg("source").filter(s => s.n >= 5).sort((a, b) => b.inv / b.n - a.inv / a.n)[0];
    if (src && src.inv) add("good", `Eng foydali manba: ${esc(src.k)}`, `Bu yerdan kelganlarning ${pc(src.inv, src.n)}% nakladnoy tuzadi (${nf(src.n)} tashrif).`, "Shu kanalga ko'proq havola joylang.");
    const ph = seg("dev").find(s => s.k === "telefon");
    if (ph && pc(ph.n, N.visits) >= 70) add("info", `${Math.round(pc(ph.n, N.visits))}% tashrif telefondan`, "Mijozlaringiz asosan telefonda ko'radi.", "Yangi rasmlar va nomlarni telefonda tekshirib chiqing.");
    if (N.devices && N.ret) add("info", `${nf(N.ret)} ta usta qayta kelgan`, `Bu davrdagi qurilmalarning ${Math.round(pc(N.ret, N.devices))}% avval ham kirgan — katalogdan doimiy foydalanishyapti.`);
    return out;
  }
  function boss(D, X) {
    const {N, P, prods, seg} = X, S = D.series;
    const top = prods.slice().sort((a, b) => b.vis - a.vis || b.val - a.val).slice(0, 6);
    const regs = seg("region"), totV = N.visits || 1;
    const lead = !N.visits ? `Bu davrda katalogga kirish bo'lmagan.` :
      `Katalogni <b>${nf(N.visits)}</b> marta ochishdi ${dl(N.visits, P.visits)}, <b>${nf(N.devices)}</b> ta qurilmadan. ` +
      (N.inv ? `<b>${nf(N.inv)}</b> ta nakladnoy tuzildi, jami <b>${usd(N.inv_sum)}</b> ${dl(N.inv_sum, P.inv_sum)}.` : `Nakladnoy tuzilmadi.`);
    const card = (lab, val, cur, prev, key, sub) => `<div class="bk"><span>${lab}</span><b>${val}</b><small>${dl(cur, prev)} <em>${sub}</em></small>${spark(S.map(s => +s[key] || 0))}</div>`;
    const I = insights(D, X);
    return `
      <section class="brief">
        <p class="brief-t">${lead}</p>
        <div class="brief-g">
          ${card("Tashriflar", nf(N.visits), N.visits, P.visits, "v", `oldin ${nf(P.visits)}`)}
          ${card("Qiziqib ko'rganlar", nf(N.m1), N.m1, P.m1, "m1", `1 daqiqadan ko'p · ${pcs(N.m1, N.visits)}`)}
          ${card("Nakladnoylar", nf(N.inv), N.inv, P.inv, "inv", `${pcs(N.inv, N.visits)} tashrifdan`)}
          ${card("Nakladnoy summasi", usd(N.inv_sum), N.inv_sum, P.inv_sum, "inv_sum", `o'rtacha ${usd(N.inv_avg)}`)}
        </div>
      </section>
      <section class="an-c"><h3>Nimaga e'tibor berish kerak</h3>
        ${I.length ? `<ul class="ins">${I.map(i => `<li class="t-${i.tone}"><b>${i.title}</b><p>${i.text}</p>${i.act ? `<p class="act">${i.act}</p>` : ""}</li>`).join("")}</ul>` : `<p class="none">Hozircha xulosa chiqarish uchun ma'lumot kam.</p>`}
      </section>
      <div class="an-g">
        <section class="an-c"><h3>Eng ko'p olinayotgan mahsulotlar<small>savatga qo'shgan tashriflar soni</small></h3>
          ${top.length ? `<ol class="rank">${top.map(p => `<li><span>${esc(p.name)}</span><b>${nf(p.vis)}</b><em>${p.val ? usd(p.val) : nf(p.q) + " dona"}</em></li>`).join("")}</ol>` : `<p class="none">Savatga hali hech narsa qo'shilmagan</p>`}
        </section>
        <section class="an-c"><h3>Mijozlar yo'li</h3>${funnel(X.F)}</section>
        <section class="an-c"><h3>Hududlar<small>IP bo'yicha, taxminiy</small></h3>
          ${regs.length ? `<ol class="rank">${regs.slice(0, 6).map(r => `<li><span>${esc(segK("region", r.k))}</span><b>${nf(r.n)}</b><em>${pcs(r.n, totV)}</em></li>`).join("")}</ol>` : `<p class="none">—</p>`}
        </section>
        <section class="an-c"><h3>Harakatlar</h3>
          <div class="mini">
            ${[["Nakladnoy PDF", N.inv_pdf, P.inv_pdf], ["Telegramga yuborildi", N.inv_tg, P.inv_tg], ["Katalog PDF", N.cat_pdf, P.cat_pdf], ["Katalog ulashildi", N.share, P.share], ["Qidiruvlar", N.search, P.search], ["Analog ochildi", N.analog, P.analog]].map(([l, a, b]) => `<div><span>${l}</span><b>${nf(a)}</b>${dl(a, b)}</div>`).join("")}
          </div>
        </section>
      </div>`;
  }
  function funnel(F) {
    const L = ["Katalogni ochdi", "1 daqiqadan ko'p qoldi", "Savatga qo'shdi", "Nakladnoy tuzdi", "PDF / Telegram yubordi"];
    return `<div class="fn">${F.map((n, i) => `<div class="fn-r"><span>${L[i]}</span><div><i style="width:${pc(n, F[0] || 1)}%"></i></div><b>${nf(n)}</b><em>${i ? pcs(n, F[0]) : ""}</em>${i && F[i - 1] ? `<small>shu bosqichda ${nf(F[i - 1] - n)} ta to'xtadi (${pcs(F[i - 1] - n, F[i - 1])})</small>` : ""}</div>`).join("")}</div>`;
  }

  /* ---------- Batafsil ---------- */
  const SUBS = [["prod", "Mahsulotlar"], ["miss", "Yo'q mahsulotlar"], ["price", "Narx o'zgarishlari"], ["search", "Qidiruvlar"], ["visits", "Tashriflar jurnali"], ["days", "Kunlar"], ["geo", "Hududlar"], ["filter", "Filtrlar"]];
  function list(D, X) {
    const sub = st.sub, nav = `<div class="subs">${SUBS.map(([k, t]) => `<button type="button" data-sub="${k}" class="${k === sub ? "on" : ""}">${t}</button>`).join("")}</div>`;
    let h = "";
    if (sub === "prod") h = `<section class="an-c"><h3>Mahsulotlar bo'yicha talab<small>ustun nomini bosib saralang</small></h3>${T("prod", [
      ["name", "Mahsulot", r => esc(r.name)],
      ["zm", "Rasm ko'rildi", r => nf(r.zm), {num: 1, tip: "Rasm necha marta kattalashtirildi"}],
      ["an", "Analog", r => nf(r.an), {num: 1, tip: "«Analoglar» necha marta ochildi"}],
      ["vis", "Savatga (tashrif)", r => nf(r.vis), {num: 1, bar: 1, tip: "Nechta tashrifda savatga qo'shildi"}],
      ["q", "Dona", r => nf(r.q), {num: 1}],
      ["val", "Qiymati", r => r.val ? usd(r.val) : "—", {num: 1, tip: "Savatga qo'shilgan dona × hozirgi narx"}],
      ["sz", "Hajmlar", r => Object.entries(r.sizes || {}).map(([s, n]) => `<span class="sz">${esc(s)} × ${nf(n)}</span>`).join("") || "—", {val: r => Object.keys(r.sizes || {}).join(",")}],
      ["inv", "Nakladnoyda", r => nf(r.inv), {num: 1, tip: "Nechta nakladnoyga kirdi"}],
      ["cr", "Savat → nakladnoy", r => r.vis ? r.cr + "%" : "—", {num: 1}]], X.prods, {sort: "vis"})}</section>`;
    if (sub === "search") h = `<section class="an-c"><h3>Qidiruvlar<small>«Keyin savatga» — qidirgandan keyin shu tashrifda savatga mahsulot qo'shganlar ulushi</small></h3>${T("search", [
      ["q", "So'z", r => esc(r.q) + (r.r === 0 ? ` <b class="tag bad">topilmadi</b>` : "")],
      ["n", "Marta", r => nf(r.n), {num: 1, bar: 1}],
      ["vis", "Tashrif", r => nf(r.vis), {num: 1}],
      ["r", "Natija", r => r.r === 0 ? `<b class="red">0</b>` : nf(r.r), {num: 1}],
      ["conv", "Keyin savatga", r => pcs(r.conv, r.vis), {num: 1, val: r => r.vis ? r.conv / r.vis : 0}]], D.searches || [], {sort: "n"})}</section>`;
    if (sub === "days") h = `<section class="an-c"><h3>${D.hourly ? "Soatlar" : "Kunlar"} bo'yicha barcha ko'rsatkichlar</h3>${T("days", [
      ["t", D.hourly ? "Soat" : "Kun", r => { const d = new Date(r.t + ":00Z"); return D.hourly ? `${d.getUTCHours()}:00` : `${dlab(d)}, ${WD[(d.getUTCDay() + 6) % 7]}`; }],
      ["v", "Tashrif", r => nf(r.v), {num: 1, bar: 1}], ["new", "Yangi", r => nf(r.new), {num: 1}], ["dev", "Qurilma", r => nf(r.dev), {num: 1}],
      ["m1", "1 daq+", r => nf(r.m1), {num: 1}], ["m10", "10 daq+", r => nf(r.m10), {num: 1}], ["avg", "O'rt. vaqt", r => dur(r.avg), {num: 1}],
      ["search", "Qidiruv", r => nf(r.search), {num: 1}], ["add", "Savatga", r => nf(r.add), {num: 1}], ["analog", "Analog", r => nf(r.analog), {num: 1}],
      ["inv", "Nakladnoy", r => nf(r.inv), {num: 1}], ["inv_sum", "Summa", r => usd(r.inv_sum), {num: 1}], ["sent", "Yuborildi", r => nf(r.sent), {num: 1}], ["share", "Ulashish/PDF", r => nf(r.share), {num: 1}]],
      D.series, {sort: "t", limit: 100})}</section>`;
    if (sub === "geo") h = `<div class="an-g">
      <section class="an-c"><h3>Viloyatlar</h3>${T("reg", [["k", "Viloyat", r => esc(segK("region", r.k))], ["n", "Tashrif", r => nf(r.n), {num: 1, bar: 1}], ["m1", "1 daq+", r => pcs(r.m1, r.n), {num: 1, val: r => r.m1 / r.n}], ["ad", "Savat", r => pcs(r.ad, r.n), {num: 1, val: r => r.ad / r.n}], ["inv", "Nakladnoy", r => nf(r.inv), {num: 1}]], X.seg("region"), {sort: "n", search: false})}</section>
      <section class="an-c"><h3>Shahar va tumanlar</h3>${T("city", [["city", "Joy", r => `${esc(r.city)}<small>${esc(r.region || "")}</small>`], ["n", "Tashrif", r => nf(r.n), {num: 1, bar: 1}], ["inv", "Nakladnoy", r => nf(r.inv), {num: 1}]], D.cities || [], {sort: "n", search: false, empty: "Bu davrda shahar aniqlangan tashrif yo'q"})}</section></div>`;
    if (sub === "filter") h = `<section class="an-c"><h3>Qaysi filtrlarni tanlashadi</h3>${T("filter", [["val", "Tanlov", r => `<small>${FK[r.k] || esc(r.k)}</small>${esc(r.k === "cat" ? CAT[r.val] || r.val : r.val === "all" ? "Hammasi" : r.val)}`], ["n", "Marta", r => nf(r.n), {num: 1, bar: 1}]], D.filters || [], {sort: "n"})}</section>`;
    if (sub === "miss") h = missView(D);
    if (sub === "price") h = priceView();
    if (sub === "visits") {
      const VF = [["all", "Hammasi"], ["cart", "Savatga qo'shganlar"], ["inv", "Nakladnoy tuzganlar"], ["ret", "Qaytib kelganlar"], ["long", "10 daqiqadan ko'p"], ["bounce", "10 soniyada chiqib ketganlar"]];
      const f = {all: () => 1, cart: v => v.has_add, inv: v => v.has_inv, ret: v => v.is_return, long: v => v.secs >= 600, bounce: v => v.secs < 10}[st.vf];
      const V = (D.visits || []).filter(f);
      h = `<section class="an-c"><h3>Tashriflar jurnali<small>oxirgi 300 ta tashrif · bosing — har bir harakat va uning vaqti ochiladi</small></h3>
        <div class="subs sm">${VF.map(([k, t]) => `<button type="button" data-vf="${k}" class="${k === st.vf ? "on" : ""}">${t}</button>`).join("")}</div>
        ${V.length ? `<div class="vl">${V.map(v => { const d = new Date(+new Date(v.started) + TZ); return `<details class="vr${v.has_inv ? " inv" : v.has_add ? " cart" : ""}">
          <summary><b>${dlab(d)}, ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}</b>
            <span>${esc(v.city || v.region || "Hudud aniqlanmagan")}</span><span>${esc(v.dev || "")} · ${esc(v.os || "")} · ${v.lang === "ru" ? "ruscha" : "o'zbekcha"}</span><span>${dur(v.secs)}</span>
            ${v.is_return ? `<span class="tag">${nf(v.prior + 1)}-tashrifi</span>` : `<span class="tag new">yangi</span>`}${v.ref ? `<span class="muted">${esc(v.ref)}</span>` : ""}
            <span class="cnt">${v.acts.length ? nf(v.acts.length) + " ta harakat" : "faqat ko'rib chiqdi"}</span></summary>
          ${v.acts.length ? `<ol class="tl">${v.acts.map(([s, t, dd]) => `<li class="a-${t}"><time>${mmss(Math.max(0, s))}</time><b>${ACT[t] || t}</b><span>${actTxt(t, dd || {})}</span></li>`).join("")}</ol>` : ""}</details>`; }).join("")}</div>` : `<p class="none">Bu filtr bo'yicha tashrif yo'q</p>`}</section>`;
    }
    return nav + h;
  }


  /* ---------- Yo'q mahsulotlar: searches with no result + explicit requests ---------- */
  const MS = (() => { try { return JSON.parse(ls("kat-miss") || "{}"); } catch (e) { return {}; } })();
  const msSave = () => ls("kat-miss", JSON.stringify(MS));
  const norm = t => String(t || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  function maybe(q) { // a catalog product whose name contains every word of the query (typo-free match the search missed)
    const w = norm(q).split(" ").filter(x => x.length >= 2); if (!w.length) return "";
    for (const [id, n] of NAMES) { const t = norm(n + " " + id); if (w.every(x => t.includes(x))) return n; }
    return "";
  }
  function missRows(D) {
    const src = D.missing || (D.searches || []).filter(s => s.r === 0).map(s => ({k: norm(s.q), q: s.q, n: s.n, req: 0, dev: s.vis, last: null}));
    return src.map(m => ({...m, st: MS[m.k] || "", hint: maybe(m.q)}));
  }
  function missView(D) {
    const all = missRows(D), showH = !!st.q["miss:h"], rows = all.filter(m => showH || m.st !== "hide");
    const dd = t => { if (!t) return "—"; const d = new Date(+new Date(t) + TZ); return `${dlab(d)}, ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };
    const hid = all.length - all.filter(m => m.st !== "hide").length;
    return `<section class="an-c"><h3>Yo'q mahsulotlar<small>katalogdan qidirib topa olmagan so'zlar va «Topmadingizmi?» tugmasi orqali kelgan so'rovlar · ko'p so'ralganini omborga olib keling</small></h3>
      ${T("miss", [
        ["q", "Nima qidirishdi", r => `${esc(r.q)}${r.st === "done" ? ` <b class="tag good">qo'shildi</b>` : ""}${r.hint ? `<small>Katalogda bor bo'lishi mumkin: ${esc(r.hint)} — nomiga shu so'zni qo'shing</small>` : ""}`],
        ["req", "So'rov", r => r.req ? `<b>${nf(r.req)}</b>` : "—", {num: 1, tip: "«Topmadingizmi? Yozing» orqali yuborilgan so'rovlar"}],
        ["dev", "Kishi", r => nf(r.dev), {num: 1, bar: 1, tip: "Nechta turli qurilmadan qidirildi"}],
        ["n", "Qidiruv", r => nf(r.n), {num: 1}],
        ["last", "Oxirgi marta", r => dd(r.last), {num: 1, val: r => r.last ? +new Date(r.last) : 0}],
        ["st", "Holat", r => `<span class="ms-b"><button type="button" data-ms="${esc(r.k)}" data-to="${r.st === "done" ? "" : "done"}">${r.st === "done" ? "Qaytarish" : "Qo'shildi"}</button><button type="button" data-ms="${esc(r.k)}" data-to="${r.st === "hide" ? "" : "hide"}">${r.st === "hide" ? "Ko'rsatish" : "Yashirish"}</button></span>`, {val: r => r.st}]],
        rows, {sort: "dev", empty: "Bu davrda topilmagan qidiruv yo'q — mijozlar qidirgan narsani topyapti"})}
      ${hid ? `<button type="button" class="more" data-msh="1">${showH ? "Yashirilganlarni berkitish" : `Yashirilgan ${nf(hid)} ta so'zni ko'rsatish`}</button>` : ""}
      <p class="none">«Qo'shildi» va «Yashirish» belgilari shu qurilmada saqlanadi.</p></section>`;
  }

  /* ---------- Narx o'zgarishlari: demand before vs after each change ---------- */
  const TRACK0 = Date.UTC(2026, 11, 18) - TZ; // first day with analytics data
  const WIN = 14;
  let PLOG = null, PD = null, PDerr = "", PDbusy = false;
  async function loadPrice() {
    if (PDbusy) return; PDbusy = true; PDerr = "";
    try {
      if (!PLOG) PLOG = await fetch("prices-log.json?an=" + Date.now()).then(r => r.ok ? r.json() : []).catch(() => []);
      const t0 = Math.max(TRACK0, Math.min(...PLOG.map(c => +new Date(c.t)), Date.now()) - WIN * 86400e3), t1 = Date.now() + 86400e3;
      PD = PLOG.length ? await fetch(`${EP}?x=pd&from=${encodeURIComponent(new Date(t0).toISOString())}&to=${encodeURIComponent(new Date(t1).toISOString())}`, {headers: {Authorization: "Bearer " + tok()}}).then(r => { if (!r.ok) throw new Error("Server xatosi: " + r.status); return r.json(); }) : [];
    } catch (e) { PDerr = e.message; }
    PDbusy = false; if (st.D) draw();
  }
  function priceRows() {
    if (!PLOG || !PD) return null;
    const byP = new Map(); PD.forEach(r => { if (!byP.has(r.id)) byP.set(r.id, []); byP.get(r.id).push(r); });
    const now = Date.now();
    return PLOG.map(c => {
      const t = +new Date(c.t), t0 = +fromYmd(ymd(new Date(t))), list = byP.get(c.id) || []; // whole Tashkent days; the change day counts as "after"
      const sum = (a, b) => { const A = Math.max(a, TRACK0), B = Math.min(b, now), days = Math.max(0, (B - A) / 86400e3); let ad = 0, qty = 0, il = 0;
        list.forEach(r => { const d = +new Date(r.d + "T00:00:00Z") - TZ; if (d >= A && d < B) { ad += r.ad; qty += +r.qty; il += r.il; } }); return {days, ad, qty, il}; };
      const b = sum(t0 - WIN * 86400e3, t0), a = sum(t0, t0 + WIN * 86400e3);
      const rb = b.days >= 1 ? b.ad / b.days : null, ra = a.days >= 1 ? a.ad / a.days : null;
      return {...c, ts: t, name: NAMES.get(c.id) || c.id, dp: c.from ? (c.to - c.from) / c.from * 100 : 0, b, a, rb, ra, eff: rb !== null && ra !== null && (rb || ra) ? (ra - rb) / Math.max(rb, .01) * 100 : null};
    }).sort((x, y) => y.ts - x.ts);
  }
  const perDay = v => v === null ? "—" : (Math.round(v * 10) / 10).toString().replace(".", ",") + " / kun";
  function priceView() {
    if (!PLOG || !PD) { if (!PDbusy && !PDerr) loadPrice(); return `<section class="an-c"><h3>Narx o'zgarishlari</h3><p class="none">${PDerr ? esc(PDerr) : "Yuklanmoqda…"}</p></section>`; }
    const R = priceRows();
    return `<section class="an-c"><h3>Narx o'zgarishlari va talab<small>har bir narx o'zgarishidan ${WIN} kun oldin va keyin: mahsulot necha marta savatga qo'shilgan (kunlik o'rtacha). Admin panelda narx saqlanganda o'zi yoziladi.</small></h3>
      ${T("price", [
        ["name", "Mahsulot", r => `${esc(r.name)}<small>${esc(r.s)}</small>`],
        ["ts", "Sana", r => { const d = new Date(r.ts + TZ); return `${dlab(d)} ${d.getUTCFullYear()}`; }, {num: 1, val: r => r.ts}],
        ["dp", "Narx", r => `${usd(r.from)} → <b>${usd(r.to)}</b> <i class="${r.dp > 0 ? "ddn" : "dup"}">${r.dp > 0 ? "+" : "−"}${Math.abs(Math.round(r.dp * 10) / 10)}%</i>`, {num: 1, val: r => r.dp}],
        ["rb", "Savatga: oldin", r => r.rb === null ? `<small>kuzatuv yo'q edi</small>` : perDay(r.rb), {num: 1, val: r => r.rb ?? -1}],
        ["ra", "Savatga: keyin", r => r.ra === null ? `<small>hali erta</small>` : perDay(r.ra), {num: 1, val: r => r.ra ?? -1}],
        ["eff", "Talab o'zgarishi", r => r.eff === null ? "—" : `<i class="${r.eff >= 0 ? "dup" : "ddn"}">${r.eff >= 0 ? "+" : "−"}${Math.abs(Math.round(r.eff))}%</i>`, {num: 1, val: r => r.eff ?? -1e9}],
        ["il", "Nakladnoyda (oldin / keyin)", r => `${nf(r.b.il)} / ${nf(r.a.il)}`, {num: 1, val: r => r.a.il - r.b.il}]],
        R, {sort: "ts", empty: "Narx hali o'zgartirilmagan"})}
      <p class="none">Talab o'zgarishi faqat ikkala tomonda kamida 1 kunlik ma'lumot bo'lsa hisoblanadi. Analitika ${dlab(new Date(TRACK0 + TZ))}dan beri yig'ilmoqda, undan oldingi o'zgarishlarda «oldin» bo'sh qoladi.</p></section>`;
  }
  function priceInsights(add) {
    if (!PLOG) { if (!PDbusy && !PDerr) loadPrice(); return; }
    const R = priceRows() || [];
    const recent = R.filter(r => r.ts >= +st.from - WIN * 86400e3 && r.eff !== null && (r.b.ad + r.a.ad) >= 3).sort((a, b) => Math.abs(b.eff) - Math.abs(a.eff))[0];
    if (recent) add(recent.eff < -20 && recent.dp > 0 ? "bad" : recent.eff > 20 ? "good" : "info", `${esc(recent.name)}: narx ${recent.dp > 0 ? "oshgach" : "tushgach"} talab ${recent.eff >= 0 ? "+" : "−"}${Math.abs(Math.round(recent.eff))}%`,
      `${usd(recent.from)} → ${usd(recent.to)}. Savatga qo'shish ${perDay(recent.rb)} → ${perDay(recent.ra)}.`, recent.eff < -20 && recent.dp > 0 ? "Narxni qayta ko'rib chiqing yoki karobka chegirmasi qo'ying." : "Batafsil: «Batafsil → Narx o'zgarishlari».");
  }

  /* ---------- Tahlilchi ---------- */
  const METS = [["v", "Tashriflar", nf], ["new", "Yangi qurilmalar", nf], ["dev", "Noyob qurilmalar", nf], ["m1", "1 daqiqadan ko'p", nf], ["m10", "10 daqiqadan ko'p", nf], ["avg", "O'rtacha vaqt", dur], ["search", "Qidiruvlar", nf], ["add", "Savatga qo'shish", nf], ["analog", "Analog ochish", nf], ["inv", "Nakladnoylar", nf], ["inv_sum", "Nakladnoy summasi", usd], ["sent", "PDF/Telegram yuborish", nf], ["share", "Katalog ulashish/PDF", nf]];
  const heatCell = (a, b) => { const p = pc(a, b); return `<span class="hc" style="--a:${Math.min(1, p / 60)}">${b ? p + "%" : "—"}</span>`; };
  function deep(D, X) {
    const {N, heat, F} = X, M = METS.find(m => m[0] === st.met) || METS[0];
    const tot = D.series.reduce((a, s) => a + (+s[M[0]] || 0), 0), ptot = D.pseries.reduce((a, s) => a + (+s[M[0]] || 0), 0);
    const segRows = X.seg(st.seg), sn = segRows.reduce((a, s) => a + s.n, 0);
    const hmax = Math.max(1, ...heat.flat());
    const C = D.cohort || [], weeks = [...new Set(C.map(c => c[0]))], kmax = Math.min(8, Math.max(0, ...C.map(c => c[1])));
    const cAt = (w, k) => (C.find(c => c[0] === w && c[1] === k) || [0, 0, 0])[2];
    const q = a => a ? a.map(v => dur(v)) : null, ta = D.tta || {};
    const segCols = [["k", DIM[st.seg], r => esc(segK(st.seg, r.k))], ["n", "Tashrif", r => nf(r.n), {num: 1, bar: 1}], ["sh", "Ulush", r => pcs(r.n, sn), {num: 1, val: r => r.n}],
      ["m1", "1 daq+", r => heatCell(r.m1, r.n), {num: 1, val: r => r.m1 / r.n}], ["ad", "Savatga", r => heatCell(r.ad, r.n), {num: 1, val: r => r.ad / r.n}],
      ["inv", "Nakladnoy", r => heatCell(r.inv, r.n), {num: 1, val: r => r.inv / r.n}], ["snt", "Yubordi", r => heatCell(r.snt, r.n), {num: 1, val: r => r.snt / r.n}], ["avg", "O'rt. vaqt", r => dur(r.avg), {num: 1}]];
    return `
      <section class="an-c"><div class="h3r"><h3>Ko'rsatkich dinamikasi<small>to'q chiziq — tanlangan davr, uzuq chiziq — oldingi davr</small></h3>
        <select id="anMet" aria-label="Ko'rsatkich">${METS.map(m => `<option value="${m[0]}" ${m[0] === M[0] ? "selected" : ""}>${m[1]}</option>`).join("")}</select></div>
        <p class="tot">${M[0] === "avg" ? `O'rtacha: <b>${dur(N.avg)}</b>` : `Jami: <b>${M[2](tot)}</b> ${dl(tot, ptot)} <span>oldingi davrda ${M[2](ptot)}</span>`}</p>
        ${lineChart(D.series, D.pseries, M[0], D.hourly, M[2])}</section>
      <section class="an-c"><div class="h3r"><h3>Segmentlar bo'yicha konversiya<small>qaysi guruh sotib olishga yaqinroq; rang to'qroq — ulush yuqoriroq</small></h3>
        <select id="anSeg" aria-label="Segment">${Object.entries(DIM).map(([k, t]) => `<option value="${k}" ${k === st.seg ? "selected" : ""}>${t}</option>`).join("")}</select></div>
        ${T("seg", segCols, segRows, {sort: "n", search: false})}</section>
      <div class="an-g">
        <section class="an-c"><h3>Hafta kuni × soat<small>Toshkent vaqti, tashriflar soni</small></h3>
          <div class="hm"><span></span>${Array.from({length: 24}, (_, h) => `<span class="hx">${h % 3 ? "" : h}</span>`).join("")}
          ${heat.map((r, d) => `<span class="hy">${WD[d]}</span>${r.map((n, h) => `<i style="--a:${n ? .12 + n / hmax * .88 : 0}" title="${WDF[d]}, ${h}:00 — ${nf(n)} tashrif"></i>`).join("")}`).join("")}</div></section>
        <section class="an-c"><h3>Vaqt va hajm<small>median; qavsda — tashriflarning o'rtadagi yarmi</small></h3>
          <div class="tta">
            ${[["Birinchi savatga qo'shishgacha", q(ta.add)], ["Nakladnoy tuzishgacha", q(ta.inv)]].map(([l, v]) => `<div><span>${l}</span>${v ? `<b>${v[1]}</b><small>${v[0]} – ${v[2]}</small>` : `<b>—</b><small>ma'lumot yo'q</small>`}</div>`).join("")}
            <div><span>Bir tashrifda harakat</span><b>${ta.epv ?? "—"}</b><small>qidiruv, savat, analog…</small></div>
            <div><span>Nakladnoyda mahsulot turi</span><b>${ta.items ?? "—"}</b><small>o'rtacha</small></div>
            <div><span>O'rtacha nakladnoy</span><b>${usd(N.inv_avg)}</b><small>${nf(N.inv)} ta nakladnoy</small></div>
            <div><span>Qaytganlar ulushi</span><b>${pcs(N.ret, N.devices)}</b><small>${nf(N.ret)} / ${nf(N.devices)} qurilma</small></div>
          </div></section>
        <section class="an-c"><h3>Qaytish kogortasi<small>shu davrda birinchi marta kirgan qurilmalardan keyingi haftalarda qaytganlar</small></h3>
          ${weeks.length ? `<div class="tb-w"><table class="coh"><thead><tr><th>Birinchi hafta</th><th class="n">Qurilma</th>${Array.from({length: kmax}, (_, k) => `<th class="n">+${k + 1} hafta</th>`).join("")}</tr></thead><tbody>
            ${weeks.map(w => { const base = cAt(w, 0); return `<tr><td>${dlab(new Date(w + "T00:00:00Z"))} haftasi</td><td class="n">${nf(base)}</td>${Array.from({length: kmax}, (_, k) => { const n = cAt(w, k + 1), p = pc(n, base); return `<td class="n"><span class="hc" style="--a:${p / 100}">${n ? p + "%" : "·"}</span></td>`; }).join("")}</tr>`; }).join("")}</tbody></table></div>
            ${kmax ? "" : `<p class="none">Qaytish haftalari hali yo'q — kamida 1 hafta ma'lumot to'planishi kerak.</p>`}` : `<p class="none">Ma'lumot yo'q</p>`}</section>
        <section class="an-c"><h3>Saytda qolish vaqti</h3>${bars(D.durs, ["<10 s", "10–60 s", "1–3 daq", "3–10 daq", "10–30 daq", "30 daq+"], {vals: true})}</section>
        <section class="an-c"><h3>Voronka va yo'qotishlar</h3>${funnel(F)}</section>
        <section class="an-c"><h3>Harakat turlari<small>davr ichidagi barcha hodisalar</small></h3>
          ${T("acts", [["k", "Harakat", r => esc(ACT[r.k] || r.k)], ["n", "Soni", r => nf(r.n), {num: 1, bar: 1}], ["pv", "Har tashrifga", r => (r.n / (N.visits || 1)).toFixed(2), {num: 1, val: r => r.n}]], Object.entries(D.acts || {}).map(([k, n]) => ({k, n})), {sort: "n", search: false})}</section>
      </div>`;
  }

  /* ---------- render + events ---------- */
  function draw() {
    const D = st.D; if (!D) return;
    const X = derive(D);
    $("#anBody").innerHTML = st.view === "boss" ? boss(D, X) : st.view === "list" ? list(D, X) : deep(D, X);
  }
  root.addEventListener("click", e => {
    const t = e.target;
    const th = t.closest("th[data-sort]"); if (th) { const [id, k] = th.dataset.sort.split(":"); const s = st.sort[id]; st.sort[id] = {k, d: s && s.k === k ? -s.d : -1}; draw(); return; }
    const sb = t.closest("[data-sub]"); if (sb) { st.sub = sb.dataset.sub; draw(); return; }
    const vf = t.closest("[data-vf]"); if (vf) { st.vf = vf.dataset.vf; draw(); return; }
    const al = t.closest("[data-all]"); if (al) { st.q[al.dataset.all + ":all"] = 1; draw(); return; }
    const cv = t.closest("[data-csv]"); if (cv) csvTable(cv.dataset.csv);
    const ms = t.closest("[data-ms]"); if (ms) { if (ms.dataset.to) MS[ms.dataset.ms] = ms.dataset.to; else delete MS[ms.dataset.ms]; msSave(); draw(); return; }
    if (t.closest("[data-msh]")) { st.q["miss:h"] = st.q["miss:h"] ? 0 : 1; draw(); return; }
  });
  root.addEventListener("change", e => {
    if (e.target.id === "anMet") { st.met = e.target.value; draw(); }
    if (e.target.id === "anSeg") { st.seg = e.target.value; draw(); }
  });
  let tq;
  root.addEventListener("input", e => {
    const id = e.target.dataset.tq; if (!id) return;
    clearTimeout(tq); tq = setTimeout(() => { st.q[id] = e.target.value; const pos = e.target.selectionStart; draw(); const n = root.querySelector(`[data-tq="${id}"]`); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 250);
  });

  /* ---------- CSV (opens in Excel; ";" separated, UTF-8 BOM) ---------- */
  const strip = s => String(s ?? "").replace(/<small>(.*?)<\/small>/g, " ($1) ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
  function saveCsv(name, rows) {
    const csv = "\ufeff" + rows.map(r => r.map(c => { const s = String(c ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(";")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], {type: "text/csv;charset=utf-8"})); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const rng = () => `${ymd(st.from)}_${ymd(new Date(+st.to - 1))}`;
  function csvTable(id) {
    const t = TABLES[id]; if (!t) return;
    saveCsv(`epco-analitika-${id}-${rng()}.csv`, [t.cols.map(c => strip(c[1])), ...t.rows.map(r => t.cols.map(c => strip(c[2] ? c[2](r) : r[c[0]])))]);
  }
  async function exportAll() {
    if (!tok() || !st.from) return;
    const b = $("#anCsv"); b.disabled = true; b.textContent = "Tayyorlanmoqda…";
    try {
      const R = await api("&export=1");
      saveCsv(`epco-harakatlar-${rng()}.csv`, [["Vaqt", "Tashrif", "Qurilma", "Harakat", "Tafsilot", "Viloyat", "Shahar", "Qurilma turi", "Tizim", "Til", "Manba", "Qaytgan", "Tashrif davomiyligi (s)"],
        ...R.map(r => [r[0], r[1], r[2], ACT[r[3]] || r[3], strip(actTxt(r[3], r[4] || {})), r[5], r[6], r[7], r[8], r[9], r[10], r[11] ? "ha" : "yo'q", r[12]])]);
    } catch (e) { $("#anRng").insertAdjacentHTML("beforeend", ` <b class="red">${esc(e.message)}</b>`); }
    finally { b.disabled = false; b.textContent = "Excel"; }
  }

  let first = true;
  document.querySelector('.tab[data-t="an"]').addEventListener("click", () => { if (first) { first = false; [st.from, st.to] = preset(st.p) || preset("7"); load(); } });
})();
