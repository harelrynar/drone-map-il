/* =========================================================
 * קליטה סלולרית (1.17) – Ookla Open Data.
 * Cellular coverage from "Speedtest® by Ookla® Global Mobile Network Performance Maps" (CC BY-NC-SA 4.0).
 *
 * הנתונים נבנים מראש (pipeline/cell_build.py ב-GitHub Actions, פעם בחודש) – משבצות z16 (כ-600 מ'),
 * ממוצע של שני הרבעונים האחרונים שפורסמו, כל המפעילים יחד. קובץ לכל משבצת z10 (כ-35 ק"מ),
 * כך שהטלפון מוריד רק את מה שמוצג. אין פירוט לפי מפעיל.
 *
 * Cell.init(map, { on })   · Cell.set(on)
 * Cell.at(lat, lon)        -> Promise<{ ok, tile, near, idx }>
 * Cell.boxHtml(res, o)     -> one coloured line for the bottom of the point panel  (o: { lang, esc })
 * Cell.bansHtml(o)         -> NOTAM warning for the layers panel  (o: { lang, esc, bans, fmtTime })
 * Cell.legendHtml(lang)
 *
 * מגבלה חשובה: המדידות נעשו בטלפונים ברמת הקרקע. בגובה טיסה הקליטה יכולה להיות שונה מאוד.
 * ========================================================= */
(function () {
  "use strict";
  const CFG = Object.assign({
    base: "data/cell/",
    minZoom: 9,
    opacity: 0.55,
    fewTests: 3,               // פחות בדיקות מזה = "מעט מדידות"
    // מהירות הורדה (Mbps): גבול עליון של כל דרגה
    steps: [
      { max: 5, c: "#c62828", he: "חלשה מאוד", en: "Very weak" },
      { max: 15, c: "#ef6c00", he: "חלשה", en: "Weak" },
      { max: 30, c: "#f9a825", he: "בינונית", en: "Fair" },
      { max: 60, c: "#9ccc65", he: "טובה", en: "Good" },
      { max: 120, c: "#43a047", he: "טובה מאוד", en: "Very good" },
      { max: Infinity, c: "#1b5e20", he: "מצוינת", en: "Excellent" }
    ]
  }, (window.APP_CONFIG && window.APP_CONFIG.cell) || {});

  const TXT = {
    he: { short: "קליטה סלולרית", noMeas: "אין מדידות", loading: "בודק…", loadErr: "לא נטען",
      noData: "אין נתונים",
      layer: "קליטה סלולרית (מהירות הורדה)", zoomHint: "מקירוב {z}", legend: "Mbps",
      banTitle: "אסור להשתמש בתקשורת סלולרית בהפעלת כטב\"ם",
      banBody: "לפי נוטאם {id}, בכל מרחב ה-FIR, בתוקף עד {to}. נתוני הקליטה כאן מיועדים לטלפון של המטיס והצוות על הקרקע (תיאום, שיחות חירום), לא לשליטה בכטב\"ם או להעברת נתונים ממנו."
    },
    en: { short: "Cellular coverage", noMeas: "No measurements", loading: "Checking…", loadErr: "Not loaded",
      noData: "No data",
      layer: "Cellular coverage (download speed)", zoomHint: "zoom {z}+", legend: "Mbps",
      banTitle: "Cellular links for UAS operation are prohibited",
      banBody: "Per NOTAM {id}, across the whole FIR, valid until {to}. Coverage here is for the pilot's and crew's phones on the ground (coordination, emergency calls), not for controlling the UAS or its data link."
    }
  };
  const t = (lang, k) => (TXT[lang] || TXT.he)[k] ?? TXT.he[k] ?? k;
  const step = d => CFG.steps.find(s => d < s.max) || CFG.steps[CFG.steps.length - 1];

  /* ---------- data ---------- */
  let index = null, indexP = null;
  const files = new Map();   // "x10_y10" -> Promise<Map("dx_dy" -> row)>
  function loadIndex() {
    if (!indexP) indexP = fetch(CFG.base + "index.json", { cache: "no-cache" })
      .then(r => { if (!r.ok) throw new Error("cell index " + r.status); return r.json(); })
      .then(j => { index = j; index.has = new Set(j.files || []); return j; })
      .catch(e => { indexP = null; throw e; });
    return indexP;
  }
  function loadFile(k) {
    let p = files.get(k);
    if (p) return p;
    p = loadIndex().then(ix => {
      if (!ix.has.has(k)) return null;
      return fetch(`${CFG.base}t/${k}.json?g=${encodeURIComponent(ix.generated || "")}`)
        .then(r => { if (!r.ok) throw new Error("cell " + k + " " + r.status); return r.json(); })
        .then(rows => { const m = new Map(); rows.forEach(r => m.set(r[0] + "_" + r[1], r)); return m; });
    });
    p.catch(() => files.delete(k));
    files.set(k, p);
    return p;
  }
  function tileXY(lat, lon, z) {
    const n = 2 ** z, r = lat * Math.PI / 180;
    return [Math.floor((lon + 180) / 360 * n), Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n)];
  }
  async function rowAt(x, y) {
    const m = await loadFile((x >> 6) + "_" + (y >> 6));
    return (m && m.get((x & 63) + "_" + (y & 63))) || null;
  }

  /* ---------- drawing: a canvas grid layer; Leaflet's tiles are the same Web Mercator grid as Ookla's ---------- */
  let map = null, layer = null, on = false;
  function makeLayer() {
    const G = L.GridLayer.extend({
      createTile(c, done) {
        const cv = document.createElement("canvas"), size = this.getTileSize();
        cv.width = size.x; cv.height = size.y;
        const z = c.z, k = 2 ** (16 - z), px = size.x / k;          // z16 tiles per map tile (per side), pixels each
        const x0 = c.x * k, y0 = c.y * k;
        const fz = Math.max(0, 10 - z);                               // map tile covers 2^fz z10 files per side
        const fx0 = z >= 10 ? c.x >> (z - 10) : c.x << fz, fy0 = z >= 10 ? c.y >> (z - 10) : c.y << fz, nf = 2 ** fz;
        const jobs = [];
        for (let i = 0; i < nf; i++) for (let j = 0; j < nf; j++) jobs.push(loadFile((fx0 + i) + "_" + (fy0 + j)).then(m => [fx0 + i, fy0 + j, m]).catch(() => null));
        Promise.all(jobs).then(res => {
          const g = cv.getContext("2d"), s = Math.max(px, 1);
          res.forEach(r => {
            if (!r || !r[2]) return;
            const bx = r[0] * 64, by = r[1] * 64;
            r[2].forEach(row => {
              const X = bx + row[0], Y = by + row[1];
              if (X < x0 || X >= x0 + k || Y < y0 || Y >= y0 + k) return;
              g.globalAlpha = row[5] < CFG.fewTests ? 0.45 : 1;
              g.fillStyle = step(row[2]).c;
              g.fillRect((X - x0) * px, (Y - y0) * px, s, s);
            });
          });
          done(null, cv);
        });
        return cv;
      }
    });
    const pane = map.createPane("p_cell");
    pane.style.zIndex = 302;               // above the base map and OSM shading, below the zones
    pane.style.pointerEvents = "none";
    return new G({ pane: "p_cell", opacity: CFG.opacity, minZoom: CFG.minZoom, maxNativeZoom: 16, updateWhenZooming: false, keepBuffer: 1 });
  }
  function init(m, opts) { map = m; set(!!(opts && opts.on)); }
  function set(v) {
    on = !!v; if (!map) return;
    if (on) { if (!layer) layer = makeLayer(); layer.addTo(map); } else if (layer) layer.remove();
  }

  /* ---------- point query ---------- */
  async function at(lat, lon) {
    const ix = await loadIndex();
    const [x, y] = tileXY(lat, lon, 16);
    const tile = await rowAt(x, y);
    let near = null;
    if (!tile || tile[5] < CFG.fewTests) {     // pool the 3x3 neighbourhood, weighted by tests
      const a = [0, 0, 0, 0];
      const rows = await Promise.all([-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => rowAt(x + i, y + j).catch(() => null))));
      rows.forEach(r => { if (!r) return; a[0] += r[2] * r[5]; a[1] += r[3] * r[5]; a[2] += r[4] * r[5]; a[3] += r[5]; });
      if (a[3]) near = [0, 0, Math.round(a[0] / a[3] * 10) / 10, Math.round(a[1] / a[3] * 10) / 10, Math.round(a[2] / a[3]), a[3]];
    }
    return { ok: true, tile, near, idx: ix };
  }

  /* ---------- HTML ---------- */
  // active NOTAMs that ban cellular links for UAS – app.js finds them (o.bans)
  function bansHtml(o) {
    if (!o.bans || !o.bans.length) return "";
    const L = o.lang;
    return o.bans.map(b => `<div class="ppl ppl-in cell-ban"><b>⚠ ${o.esc(t(L, "banTitle"))}</b><p>${o.esc(t(L, "banBody").replace("{id}", b.id).replace("{to}", b.to ? (o.fmtTime ? o.fmtTime(b.to) : b.to) : "—"))}</p></div>`).join("");
  }
  /* 1.17 – בחלון הנקודה: שורה אחת עם צבע, בלי מספרים (לבקשת הבעלים) */
  function boxHtml(res, o) {
    const L = o.lang;
    let chip;
    if (!res) chip = `<span class="muted">${o.esc(t(L, "loading"))}</span>`;
    else if (res.error) chip = `<span class="muted">${o.esc(t(L, res.noIndex ? "noData" : "loadErr"))}</span>`;
    else {
      const r = res.tile && res.tile[5] >= CFG.fewTests ? res.tile : (res.near || res.tile);
      if (!r) chip = `<span class="muted">${o.esc(t(L, "noMeas"))}</span>`;
      else { const st = step(r[2]); chip = `<b class="cell-chip" style="--cc:${st.c}">${o.esc(st[L] || st.he)}</b>`; }
    }
    return `<div class="cell-line"><span>📶 ${o.esc(t(L, "short"))}</span>${chip}</div>`;
  }
  function legendHtml(lang) {
    let prev = 0;
    return `<div class="cell-leg">${CFG.steps.map(s => {
      const lab = s.max === Infinity ? `${prev}+` : `${prev}–${s.max}`; prev = s.max;
      return `<span><i style="background:${s.c}"></i>${lab}</span>`;
    }).join("")}<em>${t(lang, "legend")}</em></div>`;
  }

  window.Cell = { init, set, at, boxHtml, bansHtml, legendHtml, t, cfg: CFG };
})();
