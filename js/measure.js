/* =========================================================
 * 1.14 – מדידת מרחק על המפה
 *
 * כפתור סרגל (📏) ליד מפה/תצ"א. במצב מדידה כל נגיעה במפה מוסיפה נקודה:
 * - ליד כל קטע: אורכו וכיוון (צפון אמיתי, 000°–359°)
 * - בפס התחתון: סה"כ, הקטע האחרון, ושטח כשהצורה נסגרת (נגיעה בנקודה הראשונה, מ-3 נקודות)
 * - גרירת נקודה מזיזה אותה; "בטל נקודה" / "נקה" / "סיום"; יחידות: מטרי או מייל ימי (נשמר במכשיר)
 * - "מהמיקום שלי" – מוסיף נקודה במיקום המכשיר, כשהוא ידוע
 * בזמן מדידה נגיעה במפה לא פותחת בדיקת נקודה. כיבוי: features.measure = false
 * ========================================================= */
window.Measure = (function () {
  "use strict";
  const R = 6371008.8;
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;

  let map = null, opt = {}, pane = null, layer = null, line = null, poly = null;
  let pts = [], marks = [], labels = [];
  let active = false, closed = false, unit = "m", startedAt = 0;
  const $ = s => document.querySelector(s);
  const T = k => opt.t ? opt.t(k) : k;

  /* ---------- geometry ---------- */
  function dist(a, b) {
    const dLat = rad(b.lat - a.lat), dLon = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function bearing(a, b) {   // initial true bearing, 0..359
    const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
    const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
    return (Math.round(deg(Math.atan2(y, x))) + 360) % 360;
  }
  function areaM2(p) {       // spherical polygon area (same formula as Leaflet.draw's geodesicArea)
    let a = 0;
    for (let i = 0; i < p.length; i++) {
      const p1 = p[i], p2 = p[(i + 1) % p.length];
      a += rad(p2.lng - p1.lng) * (2 + Math.sin(rad(p1.lat)) + Math.sin(rad(p2.lat)));
    }
    return Math.abs(a * R * R / 2);
  }
  function segs() {
    const s = [];
    for (let i = 1; i < pts.length; i++) s.push([pts[i - 1], pts[i]]);
    if (closed) s.push([pts[pts.length - 1], pts[0]]);
    return s;
  }
  const total = () => segs().reduce((t, [a, b]) => t + dist(a, b), 0);

  /* ---------- formatting ---------- */
  const he = () => opt.lang && opt.lang() === "he";
  const num = (v, d) => v.toLocaleString(he() ? "he-IL" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  function fmtD(m) {
    if (unit === "nm") { const n = m / 1852; return `${num(n, n < 10 ? 2 : 1)} ${T("msNm")}`; }
    if (m < 1000) return `${num(Math.round(m), 0)} ${T("msM")}`;
    const k = m / 1000; return `${num(k, k < 10 ? 2 : 1)} ${T("msKm")}`;
  }
  function fmtA(m2) {
    if (unit === "nm") { const n = m2 / (1852 * 1852); return `${num(n, n < 10 ? 2 : 1)} ${T("msNm2")}`; }
    if (he()) {                       // דונם = 1,000 מ"ר
      if (m2 < 1e6) return `${num(m2 / 1000, m2 < 1e4 ? 1 : 0)} ${T("msDunam")}`;
      return `${num(m2 / 1e6, 2)} ${T("msKm2")} (${num(Math.round(m2 / 1000), 0)} ${T("msDunam")})`;
    }
    if (m2 < 1e4) return `${num(Math.round(m2), 0)} m²`;
    if (m2 < 1e6) return `${num(m2 / 1e4, 1)} ha`;
    return `${num(m2 / 1e6, 2)} km²`;
  }
  const fmtB = b => String(b).padStart(3, "0") + "°";

  /* ---------- drawing ---------- */
  function vertexIcon(i) {
    const first = i === 0 && pts.length >= 3 && !closed;
    return L.divIcon({ className: "ms-pt" + (i === 0 ? " first" : "") + (first ? " can-close" : ""), iconSize: [34, 34], iconAnchor: [17, 17], html: "<i></i>" });
  }
  function redraw() {
    if (!layer) return;
    line.setLatLngs(closed ? pts.concat([pts[0]]) : pts);
    if (closed) { if (!poly) poly = L.polygon(pts, { pane: "p_measure", interactive: false, stroke: false, fillColor: "#f4a100", fillOpacity: 0.18 }).addTo(layer); else poly.setLatLngs(pts); }
    else if (poly) { poly.remove(); poly = null; }
    marks.forEach((m, i) => m.setIcon(vertexIcon(i)));
    labels.forEach(l => l.remove()); labels = [];
    segs().forEach(([a, b]) => {
      const mid = L.latLng((a.lat + b.lat) / 2, (a.lng + b.lng) / 2);
      labels.push(L.marker(mid, {
        pane: "p_measure_lbl", interactive: false, keyboard: false,
        icon: L.divIcon({ className: "ms-lbl", iconSize: null, html: `<span dir="${he() ? "rtl" : "ltr"}"><b><bdi>${fmtD(dist(a, b))}</bdi></b> <em dir="ltr">${fmtB(bearing(a, b))}</em></span>` })
      }).addTo(layer));
    });
    renderBar();
  }
  function addPoint(ll) {
    ll = L.latLng(ll.lat, ll.lng);
    pts.push(ll);
    const i = pts.length - 1;
    const m = L.marker(ll, { pane: "p_measure_pt", draggable: true, keyboard: false, icon: vertexIcon(i), bubblingMouseEvents: false, autoPan: true });
    m.on("drag", e => { const k = marks.indexOf(m); if (k >= 0) { pts[k] = e.target.getLatLng(); redraw(); } });
    m.on("dragend", () => Track("measure-drag", {}));
    m.on("click", e => {
      L.DomEvent.stop(e);
      if (marks.indexOf(m) === 0 && pts.length >= 3 && !closed) { closed = true; redraw(); Track("measure-close", { n: pts.length }); }
    });
    m.addTo(layer); marks.push(m);
    redraw();
  }

  /* ---------- bottom bar ---------- */
  function renderBar() {
    const bar = $("#measureBar"); if (!bar) return;
    const s = segs(), tot = total();
    let head, sub = "";
    if (!pts.length) head = `<span class="ms-hint">${T("msHint0")}</span>`;
    else if (pts.length === 1) head = `<span class="ms-hint">${T("msHint1")}</span>`;
    else {
      head = `<span class="ms-tl">${T(closed ? "msPerimeter" : "msTotal")}</span> <b class="ms-tot"><bdi>${fmtD(tot)}</bdi></b>`;
      if (closed) sub = `${T("msArea")}: <b><bdi>${fmtA(areaM2(pts))}</bdi></b>`;
      else {
        const [a, b] = s[s.length - 1];
        sub = `${T("msLast")}: <b><bdi>${fmtD(dist(a, b))}</bdi></b> · ${T("msBearing")} <b dir="ltr">${fmtB(bearing(a, b))}</b>` +
          (pts.length >= 3 ? `<div class="ms-tip">${T("msCloseTip")}</div>` : "");
      }
    }
    const my = opt.myPos && opt.myPos();
    bar.querySelector(".ms-read").innerHTML = `<div class="ms-h">${head}</div>` + (sub ? `<div class="ms-s">${sub}</div>` : "");
    bar.querySelector("[data-ms=undo]").disabled = !pts.length;
    bar.querySelector("[data-ms=clear]").disabled = !pts.length;
    const mb = bar.querySelector("[data-ms=mypos]");
    mb.hidden = !my || closed;
    const ub = bar.querySelector("[data-ms=unit]");
    ub.innerHTML = `<span aria-hidden="true">⇄</span> ${T(unit === "nm" ? "msUnitNm" : "msUnitM")}`; ub.title = T("msUnitTitle");
    document.body.style.setProperty("--mbar-h", bar.offsetHeight + "px");
  }
  function buildBar() {
    if ($("#measureBar")) return;
    const bar = document.createElement("div");
    bar.id = "measureBar"; bar.className = "measure-bar"; bar.hidden = true;
    bar.setAttribute("aria-live", "polite");
    bar.innerHTML = `<div class="ms-read"></div>
      <div class="ms-btns">
        <button type="button" data-ms="undo"><span aria-hidden="true">↶</span> <span data-t="msUndo"></span></button>
        <button type="button" data-ms="clear"><span aria-hidden="true">🗑</span> <span data-t="msClear"></span></button>
        <button type="button" data-ms="mypos" hidden><span aria-hidden="true">📍</span> <span data-t="msFromMe"></span></button>
        <button type="button" data-ms="unit" class="ms-unit"></button>
        <button type="button" data-ms="done" class="ms-done"><span data-t="msDone"></span></button>
      </div>`;
    document.body.appendChild(bar);
    L.DomEvent.disableClickPropagation(bar); L.DomEvent.disableScrollPropagation(bar);
    bar.addEventListener("click", e => {
      const b = e.target.closest("[data-ms]"); if (!b) return;
      const a = b.dataset.ms;
      if (a === "undo") undo();
      else if (a === "clear") { clear(); Track("measure-clear", {}); }
      else if (a === "mypos") { const p = opt.myPos(); if (p) { addPoint({ lat: p[0], lng: p[1] }); Track("measure-mypos", {}); } }
      else if (a === "unit") { unit = unit === "nm" ? "m" : "nm"; try { localStorage.setItem("uasmap.msUnit", JSON.stringify(unit)); } catch (e2) {} redraw(); Track("measure-unit", { unit }); }
      else if (a === "done") stop("done");
    });
  }
  function texts() {
    document.querySelectorAll("#measureBar [data-t]").forEach(el => { el.textContent = T(el.dataset.t); });
    const b = $("#btnMeasure"); if (b) { b.title = T(active ? "msStop" : "msStart"); b.setAttribute("aria-label", b.title); }
  }

  /* ---------- mode ---------- */
  function undo() {
    if (!pts.length) return;
    if (closed) closed = false;
    else { pts.pop(); const m = marks.pop(); if (m) m.remove(); }
    redraw();
  }
  function clear() {
    pts = []; closed = false;
    marks.forEach(m => m.remove()); marks = [];
    labels.forEach(l => l.remove()); labels = [];
    if (poly) { poly.remove(); poly = null; }
    if (line) line.setLatLngs([]);
    renderBar();
  }
  function start() {
    if (active) return;
    active = true; startedAt = Date.now();
    if (opt.onStart) opt.onStart();
    layer.addTo(map);
    map.doubleClickZoom.disable();   // נגיעה כפולה מהירה = שתי נקודות, לא זום
    document.body.classList.add("measuring");
    $("#measureBar").hidden = false;
    $("#btnMeasure").classList.add("on"); $("#btnMeasure").setAttribute("aria-pressed", "true");
    texts(); renderBar();
    Track("measure-start", {});
  }
  function stop(how) {
    if (!active) return;
    Track("measure-end", { how: how || "?", n: pts.length, m: Math.round(total()), closed, sec: Math.round((Date.now() - startedAt) / 1000) });
    active = false;
    clear(); layer.remove();
    map.doubleClickZoom.enable();
    document.body.classList.remove("measuring");
    $("#measureBar").hidden = true;
    $("#btnMeasure").classList.remove("on"); $("#btnMeasure").setAttribute("aria-pressed", "false");
    texts();
  }

  /** נגיעה במפה בזמן מדידה. מחזיר true אם הנגיעה נוצלה למדידה. */
  function tap(ll) {
    if (!active) return false;
    if (closed) return true;         // צורה סגורה – לא מוסיפים; "בטל נקודה" פותח אותה שוב
    addPoint(ll);
    return true;
  }

  function init(m, o) {
    map = m; opt = o || {};
    try { const u = JSON.parse(localStorage.getItem("uasmap.msUnit")); if (u === "nm" || u === "m") unit = u; } catch (e) {}
    const z = { p_measure: 655, p_measure_lbl: 665, p_measure_pt: 670 };
    Object.entries(z).forEach(([n, zi]) => { pane = map.createPane(n); pane.style.zIndex = zi; });
    map.getPane("p_measure_lbl").style.pointerEvents = "none";
    layer = L.layerGroup();
    line = L.polyline([], { pane: "p_measure", interactive: false, color: "#f4a100", weight: 4, dashArray: "10 7", className: "ms-line" }).addTo(layer);
    buildBar();
    const b = $("#btnMeasure");
    if (b) { b.hidden = false; b.onclick = () => (active ? stop("button") : start()); }
    document.addEventListener("keydown", e => { if (e.key === "Escape" && active && !(opt.sheetOpen && opt.sheetOpen())) stop("esc"); });
    texts();
  }

  return { init, tap, start, stop, isActive: () => active, relabel: () => { texts(); if (active) redraw(); } };
})();
