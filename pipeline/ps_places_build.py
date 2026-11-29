"""Adds Palestinian localities (Judea & Samaria, Gaza, East Jerusalem neighbourhoods) to the locality search.

The CBS list in basemap.json `cities` only has Israeli localities, so searching "בית לחם" / "רמאללה" found nothing.
This writes basemap.json `places`: [{he, en, p, c:[lon,lat], a:[aliases]}] – used by search and "nearest locality",
not drawn as map labels.

Source: GeoNames (CC BY 4.0) through the `geonamescache` pip package (no network needed beyond pip):
    pip install --break-system-packages geonamescache==3.0.2
    python3 pipeline/ps_places_build.py data/basemap.json

Hebrew names: a curated name (HE below) > a Hebrew GeoNames alternate name > a transliteration of the Arabic name.
Places that are already CBS localities (settlements, by Hebrew name or < 600 m away) are skipped.
"""
import json, math, re, sys, unicodedata

import geonamescache

MIN_POP = 500
# Curated Hebrew names (as on Israeli maps / in the press), keyed by GeoNames id or English name.
HE = {
    "East Jerusalem": "מזרח ירושלים", "Gaza": "עזה", "Khān Yūnis": "ח'אן יונס", "Jabālyā": "ג'באליה",
    "Hebron": "חברון", "Nablus": "שכם", "Rafaḩ": "רפיח", "Dayr al Balaḩ": "דיר אל-בלח", "Bayt Lāhyā": "בית להיא",
    "Ţūlkarm": "טול כרם", "Ramallah": "רמאללה", "Qalqīlyah": "קלקיליה", "Yaţţā": "יטא", "Al Bīrah": "אל-בירה",
    "Bayt Ḩānūn": "בית חאנון", "An Nuşayrāt": "נוסייראת", "Old City": "העיר העתיקה", "Shu‘fāţ": "שועפאט",
    "Al Burayj": "בורייג'", "Janīn": "ג'נין", "Banī Suhaylā": "בני סוהילה", "Bethlehem": "בית לחם",
    "Az̧ Z̧āhirīyah": "א-דהריה", "Bayt Ḩanīnā": "בית חנינא", "‘Aţārūt": "עטרות", "Surif City": "צוריף",
    "Ar Rām wa Ḑāḩiyat al Barīd": "א-ראם", "Ḩalḩūl": "חלחול", "Dūrā": "דורא", "Banī Na‘īm": "בני נעים",
    "Jericho": "יריחו", "Al Qarārah": "אל-קרארה", "As Samū‘": "א-סמוע", "Qabāţīyah": "קבאטיה", "Idhnā": "אידנא",
    "‘Abasān al Kabīrah": "עבסאן אל-כבירה", "Sa‘īr": "סעיר", "Al ‘Ayzarīyah": "אל-עיזריה", "Balāţah": "בלאטה",
    "Az Zuwāydah": "א-זוויידה", "Bayt Jālā": "בית ג'אלה", "Al Yāmūn": "אל-יאמון", "Ţūbās": "טובאס",
    "Şūr Bāhir": "צור באהר", "Shokat as-Sufi": "שוכת א-צופי", "Shūkat aş Şūfī": "שוכת א-צופי",
    "Bayt Sāḩūr": "בית סאחור", "Tarqūmyā": "תרקומיא", "Ya‘bad": "יעבד", "Wadi al-Joz": "ואדי אל-ג'וז",
    "Baytūnyā": "ביתוניא", "Bayt Ūmmar": "בית אומר", "‘Anātā": "ענאתא", "Abū Dīs": "אבו דיס", "Salfīt": "סלפית",
    "Al ‘Ubaydīyah": "אל-עובידיה", "Bayt Fajjār": "בית פג'אר", "Ţammūn": "טמון", "Bayt Fūrīk": "בית פוריך",
    "‘Attīl": "עתיל", "‘Arrābah": "עראבה", "Ad Dawḩah": "א-דוחה", "Sīlat al Ḩārithīyah": "סילת אל-חארתיה",
    "Taffūḩ": "תפוח", "Dayr al Ghuşūn": "דיר אל-ע'וסון", "Bayt Ūlā": "בית אולא", "Khuzā‘ah": "ח'זאעה",
    "Al Khaḑir": "אל-חדר", "Baytā al Fawqā": "ביתא", "Qaffīn": "קפין", "Jaba‘": "ג'בע", "Dhannābah": "דנאבה",
    "Ash Shuyūkh": "א-שיוח'", "Silwan": "סילוואן", "Beit Safafa": "בית צפאפא", "Jabal Mukaber": "ג'בל מוכבר",
    "At Tūr": "א-טור", "Al Bīrah‎": "אל-בירה", "Bīr Nabālā": "ביר נבאללה", "Qalandiyā": "קלנדיה",
    "Al Jīb": "אל-ג'יב", "Bīr Zayt": "ביר זית", "Sinjil": "סינג'יל", "Turmus‘ayyā": "תורמוס עיא",
    "Ḩuwwārah": "חווארה", "‘Aqrabā": "עקרבה", "Qabalān": "קבלאן", "Burqīn": "בורקין", "Zabābdeh": "זבאבדה",
    "Kafr Qaddūm": "כפר קדום", "‘Azzūn": "עזון", "Ḩablah": "חבלה", "Bal‘ā": "בלעא", "‘Anabtā": "ענבתא",
    "Dayr Istiyā": "דיר איסתיא", "Bīddū": "בידו", "Al ‘Awjā": "אל-עוג'א", "Nūr Shams": "נור שמס",
    "Jabal al Mukabbir": "ג'בל מוכבר", "Al Aţrash": "אל-אטרש", "Banī Zayd ash Sharqīyah": "בני זייד א-שרקיה",
    "Nūbā": "נובא", "Bayt ‘Awwā": "בית עווא", "Al Karmil": "אל-כרמל", "Ar Rīḩīyah": "א-ריחיה", "Ar Rāmah": "א-ראמה",
    "Ţūbā": "טובא", "Ḩizmā": "חיזמא", "Jabaʿ": "ג'בע", "Al Funduq": "אל-פונדוק", "Jīt": "ג'ית",
    "Ḩūsān": "חוסאן", "Naḩḩālīn": "נחאלין", "Wādī Fūkīn": "ואדי פוקין", "Battir": "בתיר", "Za‘tarah": "זעתרה",
    "Al Mughayyir": "אל-מוע'ייר", "Duma": "דומא", "Qusrah": "קוסרה", "Kafr Malik": "כפר מאלך", "Kafr Ni‘mah": "כפר נעמה",
    "Ni‘lin": "נעלין", "Bil‘īn": "בלעין", "An Nabī Şāliḩ": "נבי סאלח", "Kafr ad Dīk": "כפר א-דיך", "Awarta": "עוורתא",
    "‘Awartā": "עוורתא", "Burīn": "בורין", "‘Aşīrah al Qiblīyah": "עסירה אל-קבליה", "‘Aşīrah ash Shamālīyah": "עסירה א-שמאליה",
    "Tayāsīr": "תיאסיר", "Al Jiftlik": "אל-ג'יפתליך", "Fasāyil": "פצאיל", "Al Mughayyir‎": "אל-מוע'ייר",
}
# common spellings people type, beyond the GeoNames alternates
EXTRA_ALIASES = {
    "רמאללה": ["ראמאללה", "רמאלה"], "בית לחם": ["Beit Lahm", "Bethlehem"], "ג'נין": ["גנין", "ג׳נין", "Jenin"],
    "טול כרם": ["טולכרם", "Tulkarm"], "שכם": ["נבלוס", "Nablus"], "בית ג'אלה": ["בית גאלה", "Beit Jala"],
    "בית סאחור": ["Beit Sahour"], "קלקיליה": ["Qalqilya"], "ח'אן יונס": ["חאן יונס", "Khan Younis"],
    "עזה": ["Gaza City", "עזה העיר"], "אל-בירה": ["Al Bireh", "אלבירה", "בירה"], "חברון": ["Hebron", "אל ח'ליל"],
    "יריחו": ["Jericho"], "אבו דיס": ["Abu Dis"], "אל-עיזריה": ["עזריה", "Eizariya"], "ביר זית": ["Birzeit"],
}

AR2HE = {"ا": "א", "أ": "א", "إ": "א", "آ": "א", "ء": "א", "ئ": "א", "ؤ": "ו", "ب": "ב", "ت": "ת", "ث": "ת'",
         "ج": "ג'", "ح": "ח", "خ": "ח'", "د": "ד", "ذ": "ד'", "ر": "ר", "ز": "ז", "س": "ס", "ش": "ש", "ص": "צ",
         "ض": "ד", "ط": "ט", "ظ": "ט'", "ع": "ע", "غ": "ע'", "ف": "פ", "ق": "ק", "ك": "כ", "ل": "ל", "م": "מ",
         "ن": "נ", "ه": "ה", "ة": "ה", "و": "ו", "ي": "י", "ى": "א", " ": " ", "-": "-"}
SUN = set("تثدذرزسشصضطظن")
SKIP = {"‘Ez Efrayim"}     # Israeli localities GeoNames files under PS that the CBS-name/distance test misses
FINAL = {"כ": "ך", "מ": "ם", "נ": "ן", "פ": "ף", "צ": "ץ"}


def ar_to_he(ar):
    words = []
    for w in ar.split():
        w = re.sub(r"[ً-ْٰـ]", "", w)        # harakat, tatweel
        pre = ""
        if w.startswith("ال") and len(w) > 3:
            pre, w = ("א-" if w[2] in SUN else "אל-"), w[2:]     # sun letters: الشرقية -> א-שרקיה
        he = "".join(AR2HE.get(ch, "") for ch in w)
        if he and he[-1] in FINAL:
            he = he[:-1] + FINAL[he[-1]]
        words.append(pre + he)
    return " ".join(x for x in words if x).strip()


def norm(s):
    return re.sub(r"[֑-ׇ\"'`״׳\-\s]", "", s or "")


def dist_m(a, b):
    k = math.pi / 180
    x = (b[0] - a[0]) * k * math.cos((a[1] + b[1]) / 2 * k)
    return 6371000 * math.hypot(x, (b[1] - a[1]) * k)


def main(path):
    base = json.load(open(path, encoding="utf-8"))
    cbs = base["cities"]
    cbs_names = {norm(c["he"]) for c in cbs}
    gc = geonamescache.GeonamesCache(min_city_population=MIN_POP)
    src = sorted((x for x in gc.get_cities().values() if x["countrycode"] == "PS"), key=lambda x: -x["population"])
    out, seen, skipped = [], set(), []
    for x in src:
        c = [round(x["longitude"], 5), round(x["latitude"], 5)]
        alts = x.get("alternatenames") or []
        he_alts = [a for a in alts if re.search("[א-ת]", a)]
        ar = next((a for a in alts if re.search("[؀-ۿ]", a)), "")
        if x["name"] in SKIP or any(norm(a) in cbs_names for a in he_alts) or any(dist_m(c, k["c"]) < 600 for k in cbs):
            skipped.append(x["name"]); continue           # an Israeli locality – already in the CBS list
        he = HE.get(x["name"]) or (re.sub(r"[֑-ׇ]", "", he_alts[0]) if he_alts else "") or ar_to_he(ar)
        if not he:
            continue
        key = norm(he)
        if key in seen:
            continue
        seen.add(key)
        en = unicodedata.normalize("NFKD", x["name"])                 # Khān Yūnis -> Khan Yunis, ‘Anātā -> Anata
        en = re.sub(r"[^\x20-\x7e]", "", en).strip() or x["name"]
        # Hebrew + curated spellings always kept; GeoNames Latin spellings capped at 10 (lowercase-only ones are skeletons like "byt jala")
        hes = EXTRA_ALIASES.get(he, []) + [re.sub(r"[֑-ׇ]", "", a) for a in he_alts if norm(a) != key]
        lat = sorted({a for a in alts if re.fullmatch(r"[A-Za-z' \-]{3,}", a) and a != a.lower() and a.lower() != en.lower()})[:10]
        aliases = list(dict.fromkeys(hes + lat))
        out.append({"he": he, "en": en, "p": x["population"], "c": c, "a": aliases})
    base["places"] = out
    base.setdefault("sources", {})["places"] = "GeoNames (CC BY 4.0) via geonamescache %s – Palestinian localities, pop ≥ %d" % (geonamescache.__version__, MIN_POP)
    json.dump(base, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"places: {len(out)} added, {len(skipped)} skipped as CBS localities")


if __name__ == "__main__":
    main(sys.argv[1])
