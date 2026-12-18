/* Admin "Analitika" tab: reads aggregated stats from the EPCO Supabase function.
   Access is checked server-side with the admin's GitHub token (the one used for saving prices). */
(() => {
  const EP = "https://phqktyhnxrzacgdlhftt.supabase.co/functions/v1/s";
  const TZ = 5 * 3600e3; // Tashkent, UTC+5 all year
  const $ = s => document.querySelector(s), root = $("#p-an");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const nf = n => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const usd = n => { n = Math.round((n || 0) * 100) / 100; const d = n % 1 ? 2 : 0; return "$" + n.toLocaleString("en-US", {minimumFractionDigits: d, maximumFractionDigits: d}).replace(/,/g, " "); };
  const dur = s => { s = Math.round(s || 0); return s < 60 ? s + " s" : s < 3600 ? Math.floor(s / 60) + " daq " + (s % 60 ? s % 60 + " s" : "") : Math.floor(s / 3600) + " soat " + Math.floor(s % 3600 / 60) + " daq"; };
  const tok = () => { try { return (JSON.parse(localStorage.getItem("kat-gh") || "{}").token) || ""; } catch (e) { return ""; } };

  // admin's own visits are not counted unless switched on
  try { if (localStorage.getItem("kat-notrack") === null) localStorage.setItem("kat-notrack", "1"); } catch (e) {}

  /* ---------- dates (all in Tashkent time) ---------- */
  const tkNow = () => new Date(Date.now() + TZ);                       // fields read with getUTC* = Tashkent wall time
  const day0 = (y, m, d) => new Date(Date.UTC(y, m, d) - TZ);          // Tashkent midnight as a real instant
  const ymd = d => { const t = new Date(+d + TZ); return t.toISOString().slice(0, 10); };
  const fromYmd = s => { const [y, m, d] = s.split("-").map(Number); return day0(y, m - 1, d); };
  const MON = ["yan", "fev", "mar", "apr", "may", "iyun", "iyul", "avg", "sen", "okt", "noy", "dek"];
  const WD = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
  function preset(k) {
    const n = tkNow(), y = n.getUTCFullYear(), m = n.getUTCMonth(), d = n.getUTCDate(), today = day0(y, m, d), tom = day0(y, m, d + 1);
    switch (k) {
      case "today": return [today, tom];
      case "yday": return [day0(y, m, d - 1), today];
      case "7": return [day0(y, m, d - 6), tom];
      case "30": return [day0(y, m, d - 29), tom];
      case "90": return [day0(y, m, d - 89), tom];
      case "month": return [day0(y, m, 1), tom];
      case "pmonth": return [day0(y, m - 1, 1), day0(y, m, 1)];
      case "year": return [day0(y, 0, 1), tom];
      case "all": return [day0(2026, 11, 1), tom];
    }
  }
  const PRESETS = [["today", "Bugun"], ["yday", "Kecha"], ["7", "7 kun"], ["30", "30 kun"], ["90", "90 kun"], ["month", "Shu oy"], ["pmonth", "O'tgan oy"], ["year", "Shu yil"], ["all", "Hammasi"]];
  const st = {p: "7", from: null, to: null, data: null, busy: false};

  /* ---------- skeleton ---------- */
  root.innerHTML = `
    <div class="an-bar">
      <div class="an-pre" id="anPre">${PRESETS.map(([k, t]) => `<button type="button" data-p="${k}">${t}</button>`).join("")}</div>
      <div class="an-cus">
        <label>dan <input type="date" id="anFrom"></label>
        <label>gacha <input type="date" id="anTo"></label>
        <button class="btn" type="button" id="anGo">Ko'rsatish</button>
        <button class="btn" type="button" id="anRe" title="Yangilash" aria-label="Yangilash"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg></button>
      </div>
    </div>
    <p class="an-rng" id="anRng"></p>
    <div id="anBody"><div class="an-empty">Yuklanmoqda…</div></div>
    <label class="an-me"><input type="checkbox" id="anMe"> Shu qurilmadagi mening tashriflarim ham hisoblansin</label>`;

  $("#anMe").checked = (() => { try { return localStorage.getItem("kat-notrack") !== "1"; } catch (e) { return false; } })();
  $("#anMe").addEventListener("change", e => { try { localStorage.setItem("kat-notrack", e.target.checked ? "0" : "1"); } catch (x) {} });
  $("#anPre").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (b) { st.p = b.dataset.p; [st.from, st.to] = preset(st.p); load(); } });
  $("#anGo").addEventListener("click", () => {
    const a = $("#anFrom").value, b = $("#anTo").value; if (!a || !b) return;
    let f = fromYmd(a), t = new Date(+fromYmd(b) + 86400e3); if (t <= f) [f, t] = [new Date(+t - 86400e3), new Date(+f + 86400e3)];
    st.p = ""; st.from = f; st.to = t; load();
  });
  $("#anRe").addEventListener("click", () => { if (st.p) [st.from, st.to] = preset(st.p); load(); });

  function rangeLabel() {
    const a = new Date(+st.from + TZ), b = new Date(+st.to - 1 + TZ);
    const f = d => `${d.getUTCDate()}-${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    return ymd(st.from) === ymd(new Date(+st.to - 1)) ? f(a) : `${f(a)} — ${f(b)}`;
  }

  async function load() {
    document.querySelectorAll("#anPre button").forEach(b => b.classList.toggle("on", b.dataset.p === st.p));
    $("#anFrom").value = ymd(st.from); $("#anTo").value = ymd(new Date(+st.to - 1));
    $("#anRng").innerHTML = `<b>${rangeLabel()}</b> · oldingi xuddi shuncha davr bilan solishtiriladi`;
    const t = tok();
    if (!t) { $("#anBody").innerHTML = `<div class="an-empty"><b>Analitikani ko'rish uchun GitHub token kerak.</b><br>Token narxlarni saqlash uchun ishlatiladigan o'sha token. Uni bir marta kiriting.<br><br><button class="btn btn-ink" type="button" onclick="document.querySelector('.tab[data-t=gh]').click()">GitHub ulanishga o'tish</button></div>`; return; }
    st.busy = true; root.classList.add("an-busy");
    try {
      const r = await fetch(`${EP}?from=${encodeURIComponent(st.from.toISOString())}&to=${encodeURIComponent(st.to.toISOString())}`, {headers: {Authorization: "Bearer " + t}});
      if (r.status === 401) throw new Error("Token analitikaga ruxsat bermadi. GitHub ulanish bo'limida tokenni tekshiring.");
      if (!r.ok) throw new Error("Server xatosi: " + r.status);
      st.data = await r.json(); draw(st.data);
    } catch (e) {
      $("#anBody").innerHTML = `<div class="an-empty"><b>Ma'lumot olinmadi.</b><br>${esc(/fetch|network/i.test(e.message) ? "Internet aloqasini tekshiring." : e.message)}</div>`;
    } finally { st.busy = false; root.classList.remove("an-busy"); }
  }

  /* ---------- drawing ---------- */
  const delta = (a, b) => {
    if (!b && !a) return `<i class="d0">—</i>`;
    if (!b) return `<i class="dup">yangi</i>`;
    const p = Math.round((a - b) / b * 100);
    return p === 0 ? `<i class="d0">0%</i>` : `<i class="${p > 0 ? "dup" : "ddn"}">${p > 0 ? "▲" : "▼"} ${Math.abs(p)}%</i>`;
  };
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  function kpi(label, val, cur, prev, sub, fmt = nf) {
    return `<div class="kp"><span>${label}</span><b>${fmt(val)}</b><small>${delta(cur, prev)}${sub ? ` <em>${sub}</em>` : ""}</small></div>`;
  }
  function table(title, rows, cols, opts = {}) {
    const max = Math.max(1, ...rows.map(r => +r[cols[1][0]] || 0));
    const body = rows.length ? rows.slice(0, opts.limit || 15).map((r, i) => `<tr><td class="rk">${i + 1}</td><td class="nm">${cols[0][1](r)}${opts.bar ? `<i class="br" style="width:${(+r[cols[1][0]] || 0) / max * 100}%"></i>` : ""}</td>${cols.slice(1).map(c => `<td class="an-n">${c[1](r)}</td>`).join("")}</tr>`).join("")
      : `<tr><td colspan="${cols.length + 1}" class="none">${opts.empty || "Hozircha ma'lumot yo'q"}</td></tr>`;
    return `<div class="an-c${opts.wide ? " wide" : ""}"><h3>${title}${opts.note ? `<small>${opts.note}</small>` : ""}</h3><table><thead><tr><th></th>${cols.map(c => `<th>${c[2] || ""}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>`;
  }
  function bars(vals, labels, opt = {}) {
    const max = Math.max(1, ...vals);
    return `<div class="hb${opt.cls ? " " + opt.cls : ""}">${vals.map((v, i) => `<div class="hb-i" title="${esc(labels[i])}: ${nf(v)}">${opt.vals ? `<b>${nf(v)}</b>` : ""}<i style="height:${v / max * 100}%"></i><span>${labels[i]}</span></div>`).join("")}</div>`;
  }
  function chart(S, hourly) {
    if (!S.length) return "";
    const W = 1000, H = 260, pl = 34, pb = 28, pt = 12, max = Math.max(4, ...S.map(s => s.v));
    const step = Math.pow(10, Math.floor(Math.log10(max))), nice = Math.ceil(max / step) * step, bw = (W - pl) / S.length;
    const y = v => pt + (H - pt - pb) * (1 - v / nice);
    let g = "";
    for (let i = 0; i <= 4; i++) { const v = nice / 4 * i; g += `<line x1="${pl}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${pl - 6}" y="${y(v) + 4}" class="ax" text-anchor="end">${nf(v)}</text>`; }
    const every = Math.ceil(S.length / (hourly ? 12 : 10));
    S.forEach((s, i) => {
      const x = pl + i * bw, w = Math.max(2, bw * .7), cx = x + (bw - w) / 2, d = new Date(s.t + "Z");
      const lab = hourly ? `${d.getUTCHours()}:00` : `${d.getUTCDate()}-${MON[d.getUTCMonth()]}`;
      const tip = `${hourly ? lab : `${d.getUTCDate()}-${MON[d.getUTCMonth()]}, ${WD[(d.getUTCDay() + 6) % 7]}`} — tashrif: ${s.v}, 1 daq+: ${s.m1}, nakladnoy: ${s.inv}`;
      g += `<g><title>${tip}</title><rect x="${x}" y="${pt}" width="${bw}" height="${H - pt - pb}" class="hit"/><rect x="${cx}" y="${y(s.v)}" width="${w}" height="${H - pb - y(s.v)}" rx="2" class="b1"/><rect x="${cx}" y="${y(s.m1)}" width="${w}" height="${H - pb - y(s.m1)}" rx="2" class="b2"/>${s.inv ? `<circle cx="${cx + w / 2}" cy="${y(s.v) - 9}" r="${Math.min(7, 3 + s.inv)}" class="dot"/>` : ""}</g>`;
      if (i % every === 0) g += `<text x="${x + bw / 2}" y="${H - 8}" class="ax" text-anchor="middle">${lab}</text>`;
    });
    return `<svg viewBox="0 0 ${W} ${H}" class="ch" role="img" aria-label="Tashriflar grafigi">${g}</svg>
      <div class="lg"><span><i class="b1"></i>Tashriflar</span><span><i class="b2"></i>1 daqiqadan ko'p qolganlar</span><span><i class="dot"></i>Nakladnoy ochilgan</span></div>`;
  }
  const ACT = {search: "🔎", add: "🛒", analog: "⇄", zoom: "🖼", inv: "📄", inv_pdf: "PDF", inv_tg: "✈", cat_pdf: "📚", share: "🔗", lang: "🌐", cur: "💱", view: "👁"};
  const ACTN = {search: "Qidirdi", add: "Savatga qo'shdi", analog: "Analog ko'rdi", zoom: "Rasmni kattalashtirdi", inv: "Nakladnoy ochdi", inv_pdf: "Nakladnoy PDF yukladi", inv_tg: "Telegramga yubordi", cat_pdf: "Katalog PDF yukladi", share: "Katalogni ulashdi", lang: "Tilni o'zgartirdi", cur: "Valyutani o'zgartirdi", view: "Bo'lim almashtirdi"};
  const actTxt = a => a.t === "search" ? `«${a.d.q}»${a.d.r === 0 ? " (topilmadi)" : ""}` : a.t === "add" ? `${a.d.n || a.d.id} ${a.d.s || ""} ×${a.d.q || 1}` : a.t === "analog" || a.t === "zoom" ? (a.d.n || a.d.id) : a.t === "inv" ? usd(a.d.sum) : a.t === "inv_pdf" || a.t === "inv_tg" ? usd(a.d.sum) : a.t === "view" ? (a.d.v === "eol" ? "liniyadan chiqadigan" : "asosiy") : a.d.v || "";
  const regionName = r => r || "Aniqlanmagan / chet el";
  const FK = {brand: "Brend", cat: "Turkum", car: "Mashina", visc: "Yopishqoqlik"};

  function draw(D) {
    const N = D.now, P = D.prev, v = N.visits || 0;
    const fun = D.funnel, FL = ["Saytga kirdi", "1 daqiqadan ko'p qoldi", "Savatga mahsulot qo'shdi", "Nakladnoy ochdi", "PDF yoki Telegram orqali yubordi"];
    const DL = ["10 s gacha", "10–60 s", "1–3 daq", "3–10 daq", "10–30 daq", "30 daq+"];
    const hours = [...Array(24).keys()].map(h => String(h));
    let h = `
      <div class="kpis">
        ${kpi("Tashriflar", v, v, P.visits, `${nf(N.devices)} ta qurilma`)}
        ${kpi("Yangi qurilmalar", N.new, N.new, P.new, `${nf(N.ret)} ta qaytib kelgan`)}
        ${kpi("1 daqiqadan ko'p", N.m1, N.m1, P.m1, `${pct(N.m1, v)}% tashrifdan`)}
        ${kpi("10 daqiqadan ko'p", N.m10, N.m10, P.m10, `${pct(N.m10, v)}% tashrifdan`)}
        ${kpi("O'rtacha vaqt", N.avg, N.avg, P.avg, "", dur)}
        ${kpi("Nakladnoy ochildi", N.inv, N.inv, P.inv, `${pct(fun[3], v)}% tashrifdan`)}
        ${kpi("Nakladnoy PDF", N.inv_pdf, N.inv_pdf, P.inv_pdf)}
        ${kpi("Telegramga yuborildi", N.inv_tg, N.inv_tg, P.inv_tg, "nakladnoy rasmi")}
        ${kpi("Katalog PDF", N.cat_pdf, N.cat_pdf, P.cat_pdf)}
        ${kpi("Katalog ulashildi", N.share, N.share, P.share)}
        ${kpi("Savatga qo'shish", N.add, N.add, P.add, `${nf(N.carts)} ta tashrifda`)}
        ${kpi("Qidiruvlar", N.search, N.search, P.search, `${nf((D.zero || []).reduce((a, z) => a + z.n, 0))} tasi topilmagan`)}
        ${kpi("Nakladnoylar summasi", N.inv_sum, N.inv_sum, P.inv_sum, `o'rtacha ${usd(N.inv_avg)}`, usd)}
        ${kpi("Analog so'rovlari", N.analog, N.analog, P.analog)}
      </div>
      <div class="an-c wide"><h3>${D.hourly ? "Soatlar bo'yicha" : "Kunlar bo'yicha"}<small>ustuniga olib boring — aniq son chiqadi</small></h3>${v ? chart(D.series, D.hourly) : `<p class="none">Bu davrda tashrif bo'lmagan</p>`}</div>
      <div class="an-g">
        <div class="an-c"><h3>Xaridorlar yo'li<small>har bosqichga nechta tashrif yetdi</small></h3>
          <div class="fn">${fun.map((n, i) => `<div class="fn-r"><span>${FL[i]}</span><div><i style="width:${pct(n, fun[0] || 1)}%"></i></div><b>${nf(n)}</b><em>${i ? pct(n, fun[0]) + "%" : ""}</em></div>`).join("")}</div></div>
        <div class="an-c"><h3>Saytda qancha vaqt qolishdi</h3>${bars(D.durs, DL, {cls: "wide-l", vals: true})}</div>
        <div class="an-c"><h3>Qaysi soatda kirishadi<small>Toshkent vaqti</small></h3>${bars(D.hours, hours, {cls: "h24"})}</div>
        <div class="an-c"><h3>Hafta kunlari</h3>${bars(D.wdays, WD, {vals: true})}</div>
      </div>
      <div class="an-g">
        ${table("Viloyatlar", D.regions, [["region", r => esc(regionName(r.region)), "Viloyat"], ["n", r => nf(r.n), "Tashrif"], ["m1", r => nf(r.m1), "1 daq+"]], {bar: true, note: "IP manzil bo'yicha, taxminiy"})}
        ${table("Shahar va tumanlar", D.cities, [["city", r => esc(r.city) + (r.region ? `<small>${esc(r.region)}</small>` : ""), "Joy"], ["n", r => nf(r.n), "Tashrif"]], {bar: true})}
        ${table("Eng ko'p qidirilgan", D.searches, [["q", r => esc(r.q), "So'z"], ["n", r => nf(r.n), "Marta"], ["r", r => r.r === 0 ? `<b class="red">0</b>` : nf(r.r), "Topildi"]], {bar: true})}
        ${table("Topilmagan qidiruvlar", D.zero, [["q", r => esc(r.q), "So'z"], ["n", r => nf(r.n), "Marta"]], {bar: true, note: "katalogda yo'q, lekin so'ralayotgan", empty: "Hamma qidiruvlar natija berdi"})}
        ${table("Savatga eng ko'p qo'shilgan", D.added, [["name", r => esc(r.name || r.id), "Mahsulot"], ["n", r => nf(r.n), "Marta"], ["q", r => nf(r.q), "Dona"]], {bar: true, limit: 20})}
        ${table("Hajmlar", D.sizes, [["s", r => esc(r.s), "Hajm"], ["n", r => nf(r.n), "Marta"]], {bar: true})}
        ${table("Analogi so'ralganlar", D.analogs, [["name", r => esc(r.name || r.id), "Mahsulot"], ["n", r => nf(r.n), "Marta"]], {bar: true})}
        ${table("Rasmi kattalashtirilganlar", D.viewed, [["name", r => esc(r.name || r.id), "Mahsulot"], ["n", r => nf(r.n), "Marta"]], {bar: true})}
        ${table("Filtrlar", D.filters, [["val", r => `<small>${FK[r.k] || esc(r.k)}</small>${esc(r.val === "all" ? "Hammasi" : r.val)}`, "Tanlov"], ["n", r => nf(r.n), "Marta"]], {bar: true})}
        ${table("Qayerdan kelishdi", D.refs, [["k", r => esc(r.k || "noma'lum"), "Manba"], ["n", r => nf(r.n), "Tashrif"]], {bar: true, note: "QR plakat ham «to'g'ridan-to'g'ri» bo'lib ko'rinadi"})}
        ${table("Qurilma", D.devs, [["k", r => esc(r.k || "noma'lum"), "Turi"], ["n", r => nf(r.n), "Tashrif"]], {bar: true})}
        ${table("Operatsion tizim", D.oses, [["k", r => esc(r.k || "noma'lum"), "Tizim"], ["n", r => nf(r.n), "Tashrif"]], {bar: true})}
        ${table("Til", D.langs, [["k", r => r.k === "ru" ? "Ruscha" : r.k === "uz" ? "O'zbekcha" : esc(r.k || "noma'lum"), "Til"], ["n", r => nf(r.n), "Tashrif"]], {bar: true})}
      </div>
      <div class="an-c wide"><h3>Oxirgi tashriflar<small>har bir tashrifda nima qilingan</small></h3>
        ${D.recent.length ? `<div class="rc">${D.recent.map(r => { const d = new Date(+new Date(r.started) + TZ); return `<div class="rc-r">
          <div class="rc-h"><b>${d.getUTCDate()}-${MON[d.getUTCMonth()]} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}</b>
          <span>${esc(r.city || regionName(r.region))}</span><span>${esc(r.dev || "")} · ${esc(r.os || "")}</span><span>${dur(r.secs)}</span>${r.is_return ? `<span class="tag">qaytgan</span>` : `<span class="tag new">yangi</span>`}${r.ref ? `<span class="muted">${esc(r.ref)}</span>` : ""}</div>
          ${r.acts.length ? `<div class="rc-a">${r.acts.slice(0, 30).map(a => `<span title="${esc(ACTN[a.t] || a.t)}"><i>${ACT[a.t] || "•"}</i>${esc(actTxt(a))}</span>`).join("")}</div>` : `<div class="rc-a muted">faqat ko'rib chiqdi</div>`}</div>`; }).join("")}</div>` : `<p class="none">Hozircha tashrif yo'q</p>`}</div>`;
    $("#anBody").innerHTML = h;
  }

  let first = true;
  document.querySelector('.tab[data-t="an"]').addEventListener("click", () => { if (first) { first = false; [st.from, st.to] = preset(st.p); load(); } });
})();
