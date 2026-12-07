// shared by index.html and admin.html
window.KAT = (() => {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const norm = s => String(s ?? "").toLowerCase().replace(/[\s\-\/.,’'()−°]/g, "");
  // order here = order of sections in the catalog
  const CATS = {
    car: {name: "Yengil avto moylari"}, diesel: {name: "Dizel moylari"}, trans: {name: "Transmissiya va ATF"},
    moto: {name: "Mototsikl moylari"}, filter: {name: "Filtrlar"}, anti: {name: "Antifrizlar"}, ind: {name: "Sanoat moylari"}
  };
  const BADGES = {new: "Yangi", top: "TOP", hit: "Xit", sale: "Aksiya", few: "Kam qoldi", soon: "Tez orada"};
  const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
  const fmtDate = iso => { const d = new Date((iso || "") + "T00:00:00"); return isNaN(d) ? "" : `${d.getDate()}-${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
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
  return {esc, norm, CATS, BADGES, fmtDate, isNew, discount, ask, note};
})();
