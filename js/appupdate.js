/* =========================================================
 * הודעה על גרסה חדשה של האפליקציה – מ-1.15
 *
 * 1. "יש גרסה חדשה": בזמן שהמפה פתוחה (גם כאפליקציה מותקנת שנשארת
 *    פתוחה ברקע), בודקים ב-data/meta.json את הגרסה האחרונה ב-appChangelog.
 *    אם היא חדשה מהגרסה שרצה – באנר עם תקציר + "עדכן עכשיו" / "אחר כך".
 *    בדיקה: 4 שניות אחרי הטעינה, כל 30 דקות, וכשחוזרים לאפליקציה
 *    (לכל היותר פעם ב-5 דקות). "אחר כך" – עד הפתיחה הבאה של האפליקציה.
 * 2. "עודכן לגרסה X": בפתיחה הראשונה אחרי עדכון (גם עדכון שקרה לבד)
 *    – באנר "מה חדש" עם כל הגרסאות שנוספו מאז הביקור הקודם.
 *    הגרסה האחרונה שנראתה נשמרת במכשיר (uasmap.appVer).
 * בפרסום גרסה: להעלות version ב-js/config.js ולהוסיף רשומה בראש
 * appChangelog ב-data/meta.json – הטקסט שם הוא מה שהמשתמשים יראו.
 * כיבוי: features.appUpdate = false ב-js/config.js
 * ========================================================= */
(function () {
  "use strict";
  const CFG = window.APP_CONFIG || {};
  if (!(CFG.features && CFG.features.appUpdate)) return;

  const Track = window.Track || function () {};
  const App = () => window.UASApp || {};
  const lang = () => (App().lang ? App().lang() : (window.APP_LANG || "he"));
  const el = document.getElementById("appUpd");
  if (!el) return;

  const TXT = {
    he: {
      avail: "גרסה חדשה זמינה", update: "עדכן עכשיו", later: "אחר כך",
      updated: "המפה עודכנה לגרסה", whatsNew: "מה חדש", close: "סגור",
      title: "מה חדש באפליקציה", version: "גרסה", updating: "מעדכן…"
    },
    en: {
      avail: "A new version is available", update: "Update now", later: "Later",
      updated: "The map was updated to version", whatsNew: "What's new", close: "Close",
      title: "What's new in the app", version: "Version", updating: "Updating…"
    }
  };
  const t = k => (TXT[lang()] || TXT.he)[k];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const txtOf = c => (lang() === "en" ? c.en : c.he) || c.he || c.en || "";
  // "1.13.10" > "1.13.9"
  const cmp = (a, b) => {
    const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; }
    return 0;
  };
  const get = (s, k) => { try { return s.getItem(k); } catch (e) { return null; } };
  const put = (s, k, v) => { try { s.setItem(k, v); } catch (e) { /* ignore */ } };
  const KEY = "uasmap.appVer", LATER = "uasmap.appUpdLater";
  const CUR = String(CFG.version || "");

  let mode = null;   // "avail" | "updated"
  function hide() { el.hidden = true; el.innerHTML = ""; mode = null; }
  function show(html, m) { el.innerHTML = html; el.hidden = false; mode = m; }

  async function changelog() {
    const r = await fetch((CFG.dataBase || "") + "data/meta.json?v=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error("meta " + r.status);
    return ((await r.json()).appChangelog || []).filter(c => c && c.version);
  }

  function openNews(list) {
    const html = `<h2>${esc(t("title"))}</h2><ul class="near appupd-list">` +
      list.map(c => `<li><b>${esc(t("version"))} ${esc(c.version)}</b> <time>${esc(c.date || "")}</time><br>${esc(txtOf(c))}</li>`).join("") + `</ul>`;
    if (App().openSheet) App().openSheet(html, "appnews");
  }

  /* ---------- 2. עודכן לגרסה X ---------- */
  async function checkUpdated() {
    const prev = get(localStorage, KEY);
    if (!prev) { put(localStorage, KEY, CUR); return; }        // ביקור ראשון – אין מה להציג
    if (cmp(CUR, prev) <= 0) { if (prev !== CUR) put(localStorage, KEY, CUR); return; }
    let list = [];
    try { list = (await changelog()).filter(c => cmp(c.version, prev) > 0 && cmp(c.version, CUR) <= 0); } catch (e) { /* ignore */ }
    put(localStorage, KEY, CUR);
    if (!list.length) return;
    const top = list[0];
    show(`<div class="b-main"><b>✓ ${esc(t("updated"))} ${esc(CUR)}</b><div class="appupd-sum">${esc(txtOf(top))}</div></div>
      <div class="b-acts"><button class="btn small" id="auNews">${esc(t("whatsNew"))}${list.length > 1 ? ` (${list.length})` : ""}</button><button class="btn small ghost" id="auClose">${esc(t("close"))}</button></div>`, "updated");
    Track("app-updated", { from: prev, to: CUR });
    document.getElementById("auNews").onclick = () => { Track("app-news", { n: list.length }); hide(); openNews(list); };
    document.getElementById("auClose").onclick = hide;
  }

  /* ---------- 1. יש גרסה חדשה ---------- */
  let lastCheck = 0;
  async function checkRemote() {
    if (navigator.onLine === false || mode === "avail") return;
    lastCheck = Date.now();
    let list;
    try { list = await changelog(); } catch (e) { return; }
    const newer = list.filter(c => cmp(c.version, CUR) > 0);
    if (!newer.length) return;
    const latest = newer[0].version;
    if (get(sessionStorage, LATER) === latest) return;
    show(`<div class="b-main"><b>● ${esc(t("avail"))} – ${esc(t("version"))} ${esc(latest)}</b><div class="appupd-sum">${esc(txtOf(newer[0]))}</div></div>
      <div class="b-acts"><button class="btn small" id="auGo">${esc(t("update"))}</button><button class="btn small ghost" id="auLater">${esc(t("later"))}</button></div>`, "avail");
    Track("app-update-shown", { from: CUR, to: latest });
    document.getElementById("auLater").onclick = () => { put(sessionStorage, LATER, latest); Track("app-update", { how: "later", to: latest }); hide(); };
    document.getElementById("auGo").onclick = async e => {
      e.target.disabled = true; e.target.textContent = t("updating");
      Track("app-update", { how: "now", to: latest });
      // מבקשים מה-service worker לבדוק גרסה חדשה, ואז טוענים מחדש (הרשת קודמת ב-sw.js)
      try {
        const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
        if (reg) await Promise.race([reg.update(), new Promise(r => setTimeout(r, 4000))]);
      } catch (err) { /* ignore */ }
      location.reload();
    };
  }

  window.addEventListener("load", () => {
    checkUpdated().finally(() => setTimeout(() => { if (mode !== "updated") checkRemote(); }, 4000));
  });
  setInterval(() => { if (!document.hidden && mode !== "updated") checkRemote(); }, 30 * 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && mode !== "updated" && Date.now() - lastCheck > 5 * 60 * 1000) checkRemote();
  });
  window.AppUpdate = { check: checkRemote, cmp };
})();
