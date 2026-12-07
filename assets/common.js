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
  return {esc, norm, CATS, BADGES, fmtDate, isNew, discount};
})();
