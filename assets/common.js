// shared by index.html and admin.html
window.KAT = (() => {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const norm = s => String(s ?? "").toLowerCase().replace(/[\s\-\/.,’'()−°]/g, "");
  // order here = order of sections in the catalog
  const CATS = {
    car: {name: "Yengil avto moylari", ru: "Масла для легковых авто"}, diesel: {name: "Dizel moylari", ru: "Дизельные масла"}, trans: {name: "Transmissiya va ATF", ru: "Трансмиссия и ATF"},
    moto: {name: "Mototsikl moylari", ru: "Масла для мототехники"}, filter: {name: "Filtrlar", ru: "Фильтры"}, anti: {name: "Antifrizlar", ru: "Антифризы"}, ind: {name: "Sanoat moylari va surkov", ru: "Индустриальные масла и смазки"}, chem: {name: "Avtokimyo", ru: "Автохимия"}
  };
  const BADGES = {new: "Yangi", top: "TOP", hit: "Xit", sale: "Aksiya", few: "Kam qoldi", soon: "Tez orada"};
  const BADGES_RU = {new: "Новинка", top: "TOP", hit: "Хит", sale: "Акция", few: "Осталось мало", soon: "Скоро"};
  const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
  const MONTHS_RU = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  const fmtDate = (iso, lang) => { const d = new Date((iso || "") + "T00:00:00"); return isNaN(d) ? "" : lang === "ru" ? `${d.getDate()} ${MONTHS_RU[d.getMonth()]} ${d.getFullYear()}` : `${d.getDate()}-${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
  // "Yangi" shows by itself for newDays after a photo was first added
  const isNew = (p, cfg) => {
    if (p.badges && p.badges.includes("new")) return true;
    if (!p.added || p.noAutoNew) return false;
    const days = (Date.now() - new Date(p.added + "T00:00:00")) / 864e5;
    return days >= 0 && days < (cfg.newDays ?? 30);
  };
  const discount = v => v.old > v.price && v.price > 0 ? Math.round((1 - v.price / v.old) * 100) : 0;
  // in-app confirm instead of the browser's own pop-up: ask({title, text, ok, cancel, danger}) -> Promise<boolean>
  function ask(o) {
    if (typeof o === "string") o = {text: o};
    return new Promise(res => {
      const d = document.createElement("dialog");
      d.className = "ask";
      d.innerHTML = `<form method="dialog" class="ask-b">
        <div class="ask-i${o.danger ? " dg" : ""}">${o.danger ? "!" : "?"}</div>
        ${o.title ? `<h2>${esc(o.title)}</h2>` : ""}<p>${esc(o.text || "")}</p>
        <div class="ask-f"><button class="btn" value="no">${esc(o.cancel || "Bekor qilish")}</button><button class="btn ${o.danger ? "btn-red" : "btn-ink"}" value="yes">${esc(o.ok || "Ha")}</button></div>
      </form>`;
      document.body.appendChild(d);
      d.addEventListener("close", () => { res(d.returnValue === "yes"); d.remove(); });
      d.addEventListener("click", e => { if (e.target === d) d.close("no"); });
      d.showModal(); d.querySelector('[value="yes"]').focus();
    });
  }
  // short notice in the catalog's own look: note(text, "ok" | "info" | "err")
  let nt;
  function note(text, kind = "info") {
    let n = document.getElementById("note");
    if (!n) { n = document.createElement("div"); n.id = "note"; n.className = "note"; n.setAttribute("role", "status"); document.body.appendChild(n); n.addEventListener("click", () => n.classList.remove("on")); }
    const ic = {ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', err: '<path d="M12 7v6M12 16.5v.5"/>', info: '<path d="M12 11v6M12 7.5v.5"/>'}[kind] || "";
    n.className = "note " + kind;
    n.innerHTML = `<i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${ic}</svg></i><span>${esc(text)}</span>`;
    requestAnimationFrame(() => n.classList.add("on"));
    clearTimeout(nt); nt = setTimeout(() => n.classList.remove("on"), Math.min(7000, 2600 + text.length * 40));
  }
  // where a product is made: small drawn flags (emoji flags show as letters on Windows)
  const star = (cx, cy, r, rot = -90) => Array.from({length: 10}, (_, i) => {
    const a = (rot + i * 36) * Math.PI / 180, q = i % 2 ? r * .4 : r;
    return (cx + q * Math.cos(a)).toFixed(2) + "," + (cy + q * Math.sin(a)).toFixed(2);
  }).join(" ");
  const COUNTRIES = {
    AE: {ru: "Дубай", ruFull: "ОАЭ (Дубай)", name: "Dubay", full: "BAA (Dubay)", svg: '<rect width="30" height="20" fill="#fff"/><rect width="30" height="6.7" fill="#00732f"/><rect y="13.3" width="30" height="6.7" fill="#000"/><rect width="8" height="20" fill="#ff0000"/>'},
    KR: {ru: "Корея", ruFull: "Южная Корея", name: "Koreya", full: "Janubiy Koreya", svg: '<rect width="30" height="20" fill="#fff"/><path d="M10.4 7a5 5 0 0 1 9.2 6 2.5 2.5 0 0 0-4.6-2 2.5 2.5 0 0 1-4.6-4z" fill="#cd2e3a"/><path d="M19.6 13a5 5 0 0 1-9.2-6 2.5 2.5 0 0 0 4.6 2 2.5 2.5 0 0 1 4.6 4z" fill="#0047a0"/><g fill="#000"><rect x="3.4" y="2.6" width="5" height="1.1" transform="rotate(34 5.9 3.15)"/><rect x="21.6" y="2.6" width="5" height="1.1" transform="rotate(-34 24.1 3.15)"/><rect x="3.4" y="16.3" width="5" height="1.1" transform="rotate(-34 5.9 16.85)"/><rect x="21.6" y="16.3" width="5" height="1.1" transform="rotate(34 24.1 16.85)"/></g>'},
    CN: {ru: "Китай", ruFull: "Китай", name: "Xitoy", full: "Xitoy", svg: '<rect width="30" height="20" fill="#de2910"/><polygon fill="#ffde00" points="' + star(5, 5, 3) + '"/><polygon fill="#ffde00" points="' + star(10, 2, 1) + '"/><polygon fill="#ffde00" points="' + star(12, 4, 1) + '"/><polygon fill="#ffde00" points="' + star(12, 7, 1) + '"/><polygon fill="#ffde00" points="' + star(10, 9, 1) + '"/>'},
    UZ: {ru: "Узбекистан", ruFull: "Узбекистан", name: "O'zbekiston", full: "O'zbekiston", svg: '<rect width="30" height="20" fill="#fff"/><rect width="30" height="6.4" fill="#0099b5"/><rect y="13.6" width="30" height="6.4" fill="#1eb53a"/><rect y="6.4" width="30" height=".6" fill="#ce1126"/><rect y="13" width="30" height=".6" fill="#ce1126"/><circle cx="5" cy="3.2" r="2.2" fill="#fff"/><circle cx="5.9" cy="3.2" r="2" fill="#0099b5"/><g fill="#fff"><circle cx="10" cy="4.6" r=".5"/><circle cx="12" cy="4.6" r=".5"/><circle cx="14" cy="4.6" r=".5"/><circle cx="12" cy="2.6" r=".5"/><circle cx="14" cy="2.6" r=".5"/><circle cx="14" cy=".9" r=".5"/></g>'},
    TR: {ru: "Турция", ruFull: "Турция", name: "Turkiya", full: "Turkiya", svg: '<rect width="30" height="20" fill="#e30a17"/><circle cx="11" cy="10" r="5" fill="#fff"/><circle cx="12.3" cy="10" r="4" fill="#e30a17"/><polygon fill="#fff" points="' + star(17.6, 10, 2.4, 180) + '"/>'},
    RU: {ru: "Россия", ruFull: "Россия", name: "Rossiya", full: "Rossiya", svg: '<rect width="30" height="20" fill="#fff"/><rect y="6.7" width="30" height="6.6" fill="#0039a6"/><rect y="13.3" width="30" height="6.7" fill="#d52b1e"/>'},
    DE: {ru: "Германия", ruFull: "Германия", name: "Germaniya", full: "Germaniya", svg: '<rect width="30" height="20" fill="#000"/><rect y="6.7" width="30" height="6.6" fill="#dd0000"/><rect y="13.3" width="30" height="6.7" fill="#ffce00"/>'},
    JP: {ru: "Япония", ruFull: "Япония", name: "Yaponiya", full: "Yaponiya", svg: '<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="5.4" fill="#bc002d"/>'},
    KZ: {ru: "Казахстан", ruFull: "Казахстан", name: "Qozog'iston", full: "Qozog'iston", svg: '<rect width="30" height="20" fill="#00afca"/><circle cx="15" cy="9" r="3.6" fill="#fec50c"/><path d="M10 15.5q5 2.5 10 0" stroke="#fec50c" stroke-width="1.2" fill="none"/>'}
  };
  const flag = code => COUNTRIES[code] ? `<svg class="flag" viewBox="0 0 30 20" aria-hidden="true">${COUNTRIES[code].svg}</svg>` : "";
  return {esc, norm, CATS, BADGES, BADGES_RU, fmtDate, isNew, discount, ask, note, COUNTRIES, flag};
})();
