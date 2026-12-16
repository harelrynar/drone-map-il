/* =========================================================
 * הגדרות האפליקציה – כאן מוסיפים שכבות, צבעים ופיצ'רים.
 * App configuration – add layers, colors and feature flags here.
 * ========================================================= */
window.APP_CONFIG = {
  version: "1.17",

  map: {
    center: [31.45, 34.95],
    zoom: 8,
    minZoom: 7,
    maxZoom: 15,
    bounds: [[28.8, 33.0], [34.2, 37.2]]
  },

  /* מדידת שימוש – Umami Cloud. להפעלה: להדביק כאן את ה-Website ID מ-cloud.umami.is.
   * ריק = כבוי. Usage analytics – paste the Umami Website ID to enable; empty = off. */
  analytics: {
    websiteId: "9a6c2662-e9f4-478a-81e9-ce612221cb95",
    domains: ["harelrynar.github.io"]
  },

  // רדיוס (ק"מ) שבו מנחת/שדה תעופה נחשב "קרוב" לנקודה שנבדקה
  nearbyAirfieldKm: 5,

  // ציר גובה – ערכים במטרים מעל פני הקרקע לבחירה בסינון
  altitudeStepsM: [30, 50, 60, 100, 120, 150, 300, 600],

  // פיצ'רים – אפשר לכבות/להדליק בלי לגעת בקוד אחר
  features: {
    pointCheck: true,        // "אפשר לטוס כאן?"
    altitudeFilter: true,
    dateFilter: true,
    languages: ["he", "en"],
    updateBanner: true,
    watchPoints: true,       // נקודות מעקב והתראות על שינויים לידן
    places: true,            // 1.12: "המקומות שלי" – כפתור ★ במפה, שמות, מצב נוכחי ומה השתנה מאז הפעם הקודמת
    psPlaces: true,          // 1.13.3: יישובים פלסטיניים (בית לחם, רמאללה, ג'נין…) בחיפוש וב"יישוב הקרוב" – GeoNames
    search: true,
    weather: true,           // לחצן "נתונים מטאורולוגיים" בחלון הנקודה (js/weather.js)
    terrain: true,           // 1.8: גובה קרקע ותקרה אמיתית (js/terrain.js)
    osm: true,               // 1.8: מכשולים, שטח בנוי וריכוזי קהל (js/osm.js)
    traffic: true,           // 1.8: תנועה אווירית נמוכה (js/traffic.js)
    whoCall: true,           // 1.8: "למי מתקשרים?" (js/whocall.js)
    directory: true,         // 1.16: ספר טלפונים מהפמ"ת בתחתית "למי מתקשרים?" (data/directory.json)
    pwa: true,               // 1.9: התקנה כאפליקציה + עבודה בלי קליטה (js/pwa.js, sw.js)
    feedback: true,          // 1.10: "משוב והצעות" + "דווח" בכרטיס אזור/נוטאם (Google Form)
    satellite: true,         // 1.13: מתג מפה / תצ"א (Esri World Imagery)
    tapClose: true,          // 1.13.2: נגיעה במפה כשחלון פתוח – רק סוגרת אותו
    measure: true,           // 1.14: מדידת מרחק – כפתור סרגל ליד מפה/תצ"א (js/measure.js)
    appUpdate: true,         // 1.15: באנר "גרסה חדשה זמינה – עדכן עכשיו" + "עודכן לגרסה X – מה חדש" (js/appupdate.js)
    cell: true               // 1.17: קליטה סלולרית – שכבה (Ookla Open Data) + קישור למפת משרד התקשורת בחלון הנקודה (js/cell.js)
  },

  /* 1.13 – תצ"א. Esri World Imagery. מ-1.16.1: דרך שירות ה-basemap הרשמי עם מפתח API (חשבון ArcGIS
     Location Platform חינמי, תנאי Esri). המפתח גלוי בקוד, ולכן חובה להגביל אותו ב-ArcGIS לדומיין
     harelrynar.github.io (Referrer). כל עוד apiKey ריק – נשאר השירות הישן בלי מפתח (legacyUrl). */
  satellite: {
    apiKey: "AAPTaWGMaS_6NVUfDl-0Pbv7dzA..Zg1wQGts7h-h4zH0AkVS_N8rqSMoRfDCmH-CxEeCkiDBqp-V6Aaxg90jgpXqxN5kpShQ32YzIBvwGZ6t3pxCUlv5jmd05TT4Dxv53R1x7XLioDlOypuD8NkrMa6LoCXciGw0WDS8BKdRUrwSNkSoRSlW-Glt3VmMbzTHOWiI34rA5RWTAr_7g_vEMRI-XoAy1-Ms-B2mG6UD06yfsVoYdwAyadnL41fpP4EFJn9B9eL84a2AImskVhPuRQ..AT1_coHzchWw",   // נוצר 09.12.2026 ("מפת רחפנים – תצ\"א"), מוגבל ל-harelrynar.github.io. פג ב-08.12.2027 – לחדש לפני כן.
    url: "https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token={token}",
    legacyUrl: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    maxNativeZoom: 18,
    attribution: "Powered by Esri · תצ\"א/Imagery © Esri, Maxar, Earthstar Geographics"
  },

  /* 1.10 – טופס משוב (Google Forms של הבעלים, "מפת אזורי כטב״ם – משוב"). התשובות נכנסות לגיליון
     "מפת אזורי כטב״ם – משוב (תגובות)" ב-Drive. השדות ממולאים מראש דרך entry.<id>.
     ערך kindError חייב להיות זהה לנוסח האפשרות בטופס. */
  feedback: {
    url: "https://docs.google.com/forms/d/e/1FAIpQLSfpKFVSpq13yyc4acTFW02qcDxChbIc8liaeu2qPD0CZXHrsw/viewform",
    fields: { kind: "entry.618581239", version: "entry.428140725", area: "entry.963416057" },
    kindError: "טעות במפה"
  },

  /* 1.8 – גובה קרקע: Open-Meteo Elevation (Copernicus DEM ~90 מ'), נשלף מהדפדפן בכל בדיקת נקודה. */
  terrain: {
    url: "https://api.open-meteo.com/v1/elevation",
    marginM: 30              // אזור שרצפתו (ביחס לפני הים) גבוהה מגובה הטיסה שנבחר ביותר מזה – לא נספר בתשובה
  },

  /* 1.8 – מכשולים / שטח בנוי / ריכוזי קהל מ-OpenStreetMap. הקבצים נבנים ב-pipeline/osm_build.py
   * (GitHub Actions: osm-layers) לרשת תאים של 0.25°. */
  osm: {
    base: "data/osm/",
    minZoom: { lines: 11, built: 10, pts: 12, tall: 14, crowd: 14 },   // מאיזה קירוב כל תת-שכבה מוצגת
    nearObstacleM: 300,      // רדיוס "מכשולים בסביבה" בחלון הנקודה
    nearCrowdM: 300,         // רדיוס "ריכוזי קהל"
    nearBuiltM: 150          // "שטח בנוי במרחק…"
  },

  /* 1.8 – תנועה אווירית נמוכה: אותו קובץ ADS-B שהאוסף של בטא ה-GNSS מפרסם פעם בדקה. */
  traffic: {
    maxAltFt: 5000,          // "נמוך" = מתחת לגובה ברומטרי זה
    nearKm: 10,              // רדיוס "תנועה בסביבה" בחלון הנקודה
    staleSec: 240
  },

  /* 1.17 – קליטה סלולרית: Ookla Open Data (CC BY-NC-SA 4.0 – שימוש לא מסחרי בלבד), משבצות של כ-600 מ',
   * ממוצע שני הרבעונים האחרונים, כל המפעילים יחד. נבנה ב-pipeline/cell_build.py (GitHub Actions: cell-layer,
   * פעם בחודש). מפת משרד התקשורת לא נפתחת על נקודה (נבדק 16.12.2026), ולכן מעתיקים את שם היישוב הקרוב. */
  cell: {
    base: "data/cell/",
    minZoom: 9,              // מתחת לזה השכבה לא מוצגת (יותר מדי קבצים לטלפון)
    opacity: 0.55,
    mocUrl: "https://israelmoc.cellmaps.com/?page=Map"
  },

  /* מזג אוויר – Open-Meteo (ללא מפתח, נשלף מהדפדפן בזמן הלחיצה).
   * Weather – Open-Meteo, no key; fetched from the browser on demand. */
  weather: {
    url: "https://api.open-meteo.com/v1/forecast",
    cacheMinutes: 5,         // לא שולפים שוב את אותה נקודה (תא של ~1 ק"מ) בתוך פרק הזמן הזה
    forecastHours: 3,        // אורך התחזית במשפט הקצר
    minVisibilityKm: 3       // מתחת לזה הראות מסומנת (תנאי VLOS בב'-09)
  },

  /* שכבות. severity קובע את הצבע של תשובת "אפשר לטוס כאן?":
   * 3 = אסור/דורש אישור, 2 = זהירות/תיאום, 1 = מידע */
  layers: {
    uasProhibited: { color: "#8a0a2e", fill: 0.35, dash: null, severity: 3, on: true, he: "אסור לכטב\"ם (LLU)", en: "UAS no-fly (LLU)" },
    prohibited: { color: "#d7263d", fill: 0.28, dash: null,    severity: 3, on: true,  he: "אזור אסור (P)",          en: "Prohibited (P)" },
    restricted: { color: "#f46036", fill: 0.22, dash: null,    severity: 3, on: true,  he: "אזור מוגבל (R)",         en: "Restricted (R)" },
    danger:     { color: "#e2a400", fill: 0.18, dash: "6 4",   severity: 3, on: true,  he: "אזור מסוכן (D)",         en: "Danger (D)" },
    uas:        { color: "#2e86ab", fill: 0.20, dash: null,    severity: 2, on: true,  he: "אזור טיסה לכטב\"ם", en: "UAS flight area" },
    notam:      { color: "#9b5de5", fill: 0.22, dash: null,    severity: 3, on: true,  he: "סגירה זמנית (נוטאם)",     en: "Temporary closure (NOTAM)" },
    notamApprox:{ color: "#ff00a8", fill: 0.12, dash: "2 6",   severity: 3, on: true,  he: "נוטאם – מיקום משוער",     en: "NOTAM – approximate area" },
    nature:     { color: "#2d6a4f", fill: 0.16, dash: "4 3",   severity: 3, on: true,  he: "שמורות, גנים וקינון (רט\"ג)", en: "Nature closures (INPA)" },
    ctr:        { color: "#3a86ff", fill: 0.06, dash: "10 5",  severity: 2, on: true,  he: "מרחב פיקוח CTR / ATZ", en: "Control zone (CTR/ATZ)" },
    airfield:   { color: "#111111", fill: 0.9,  dash: null,    severity: 2, on: true,  he: "שדה תעופה / מנחת",       en: "Airport / airstrip" },
    heliport:   { color: "#2b9348", fill: 0.9,  dash: null,    severity: 2, on: true,  he: "מנחת מסוקים",            en: "Heliport" }
  },

  // סדר ציור (התחתון ראשון)
  drawOrder: ["ctr", "nature", "uas", "danger", "restricted", "prohibited", "uasProhibited", "notam", "notamApprox", "airfield", "heliport"],

  sources: {
    aip: [
      { he: "פמ\"ת – פרק ב' (טיסות)", url: "https://www.gov.il/he/pages/aip?chapterIndex=5" },
      { he: "פמ\"ת – פרק ד' (שדות תעופה)", url: "https://www.gov.il/he/pages/aip?chapterIndex=7" },
      { he: "פמ\"ת – פרק ה' (מנחתים)", url: "https://www.gov.il/he/pages/aip?chapterIndex=8" },
      { he: "פמ\"ת א'-17 – אזורים אסורים, מוגבלים ומסוכנים", url: "https://www.gov.il/BlobFolder/guide/aip/he/%D7%90'-17.pdf" },
      { he: "פמ\"ת ב'-09 – טיסות כטב\"ם", url: "https://www.gov.il/BlobFolder/guide/aip/he/%D7%91'-09.pdf" },
      { he: "AIP ישראל (eAIP) – ENR 5.1, AD 2", url: "https://www.gov.il/en/Departments/General/electronic-aip" }
    ],
    notam: { he: "נוטאם – רת\"א", url: "https://brin.iaa.gov.il/aeroinfo/AeroInfo.aspx?msgType=Notam" },
    weather: { he: "מזג אוויר – Open-Meteo (CC BY 4.0)", url: "https://open-meteo.com/" },
    extra: [
      { he: "גובה קרקע – Open-Meteo Elevation (Copernicus DEM)", url: "https://open-meteo.com/en/docs/elevation-api" },
      { he: "מכשולים, שטח בנוי וריכוזי קהל – © OpenStreetMap contributors (ODbL)", url: "https://www.openstreetmap.org/copyright" },
      { he: "תנועה אווירית – ADS-B קהילתי: adsb.fi", url: "https://adsb.fi" },
      { he: "יישובים ביהודה ושומרון ובעזה (חיפוש) – GeoNames (CC BY 4.0)", url: "https://www.geonames.org/" },
      { he: "קליטה סלולרית – Speedtest® by Ookla® Global Mobile Network Performance Maps (CC BY-NC-SA 4.0)", url: "https://github.com/teamookla/ookla-open-data" },
      { he: "קליטה לפי מפעיל – מפת הקליטה של משרד התקשורת", url: "https://israelmoc.cellmaps.com/?page=Map" }
    ]
  }
};
