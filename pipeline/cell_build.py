#!/usr/bin/env python3
"""
1.17 – שכבת קליטה סלולרית מתוך Ookla Open Data (Speedtest by Ookla, CC BY-NC-SA 4.0).
Cellular coverage layer from Ookla's open "Global Mobile Network Performance Maps".

Runs in GitHub Actions (workflow cell-layer) – the Claude build environment can't reach the S3 bucket.

What it does:
  1. Finds the two newest quarterly "mobile" files that exist on the public bucket.
  2. Keeps only z16 tiles (~600 m) inside the map bounds of Israel.
  3. Combines the two quarters per tile, weighted by the number of tests (≈ half a year, like the
     Ministry of Communications map).
  4. Writes data/cell/index.json + data/cell/t/<x10>_<y10>.json (one file per z10 tile, ~35 km),
     so the phone downloads only what is on screen.

Usage: python3 pipeline/cell_build.py OUT_DIR [--quarters 2] [--local FILE.parquet ...]
Each tile row: [dx, dy, down_mbps, up_mbps, latency_ms, tests, devices]
  dx, dy = z16 x/y minus the z10 parent's first z16 tile (0..63).
"""
import argparse, datetime as dt, json, os, subprocess, sys

BUCKET = "https://ookla-open-data.s3.amazonaws.com/parquet/performance/type=mobile"
# map bounds (js/config.js map.bounds, a little tighter): lat 29.3–33.5, lon 34.0–36.0
S, N, W, E = 29.3, 33.5, 34.0, 36.0
Z = 16


def lonlat_to_tile(lon, lat, z):
    import math
    n = 2 ** z
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n)
    return x, y


def quarter_url(year, q):
    month = (q - 1) * 3 + 1
    return f"{BUCKET}/year={year}/quarter={q}/{year}-{month:02d}-01_performance_mobile_tiles.parquet"


def exists(url):
    r = subprocess.run(["curl", "-sS", "-I", "-o", "/dev/null", "-w", "%{http_code}", "-m", "30", url],
                       capture_output=True, text=True)
    return r.stdout.strip() == "200"


def newest_quarters(k):
    today = dt.date.today()
    y, q = today.year, (today.month - 1) // 3 + 1
    found = []
    for _ in range(12):
        u = quarter_url(y, q)
        if exists(u):
            found.append((y, q, u))
            if len(found) == k:
                break
        q -= 1
        if q == 0:
            y, q = y - 1, 4
    return found


def read_tiles(path):
    import pyarrow.parquet as pq
    import pyarrow.compute as pc
    x0, y1 = lonlat_to_tile(W, S, Z)
    x1, y0 = lonlat_to_tile(E, N, Z)
    cols = ["quadkey", "avg_d_kbps", "avg_u_kbps", "avg_lat_ms", "tests", "devices"]
    t = pq.read_table(path, columns=cols)
    # quick pre-filter on the z8 prefix of the quadkey
    pre = set()
    for X in range(x0 >> 8, (x1 >> 8) + 1):
        for Y in range(y0 >> 8, (y1 >> 8) + 1):
            s = ""
            for i in range(8, 0, -1):
                m = 1 << (i - 1)
                s += str((1 if X & m else 0) + (2 if Y & m else 0))
            pre.add(s)
    mask = pc.is_in(pc.utf8_slice_codeunits(t["quadkey"], 0, 8), value_set=__import__("pyarrow").array(sorted(pre)))
    t = t.filter(mask).to_pylist()
    out = {}
    for r in t:
        qk = r["quadkey"]
        x = y = 0
        for ch in qk:
            d = int(ch)
            x = (x << 1) | (d & 1)
            y = (y << 1) | (d >> 1)
        if len(qk) != Z or not (x0 <= x <= x1 and y0 <= y <= y1):
            continue
        out[(x, y)] = r
    return out


def combine(parts):
    tiles = {}
    for part in parts:
        for k, r in part.items():
            n = r["tests"] or 0
            if n <= 0:
                continue
            a = tiles.setdefault(k, [0.0, 0.0, 0.0, 0, 0])
            a[0] += r["avg_d_kbps"] * n
            a[1] += r["avg_u_kbps"] * n
            a[2] += r["avg_lat_ms"] * n
            a[3] += n
            a[4] += r["devices"] or 0      # devices can repeat across quarters – an upper bound
    return tiles


def write(tiles, out_dir, quarters):
    os.makedirs(os.path.join(out_dir, "t"), exist_ok=True)
    files = {}
    for (x, y), a in tiles.items():
        n = a[3]
        row = [x & 63, y & 63, round(a[0] / n / 1000, 1), round(a[1] / n / 1000, 1), round(a[2] / n), n, a[4]]
        files.setdefault(f"{x >> 6}_{y >> 6}", []).append(row)
    for k, rows in files.items():
        rows.sort()
        with open(os.path.join(out_dir, "t", k + ".json"), "w") as f:
            json.dump(rows, f, separators=(",", ":"))
    first, last = quarters[-1], quarters[0]
    q_from = dt.date(first[0], (first[1] - 1) * 3 + 1, 1)
    ly, lq = last
    q_to = dt.date(ly + (lq == 4), (lq * 3) % 12 + 1, 1)      # first day after the newest quarter
    index = {
        "generated": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "source": "Speedtest® by Ookla® Global Mobile Network Performance Maps (CC BY-NC-SA 4.0)",
        "quarters": [f"{y}-Q{q}" for y, q in reversed(quarters)],
        "from": q_from.isoformat(), "to": q_to.isoformat(),
        "z": Z, "cellZ": 10,
        "files": sorted(files),
        "counts": {"tiles": len(tiles), "tests": sum(a[3] for a in tiles.values())}
    }
    with open(os.path.join(out_dir, "index.json"), "w") as f:
        json.dump(index, f, ensure_ascii=False, indent=1)
    print(json.dumps(index["counts"]), index["quarters"], len(files), "files")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--quarters", type=int, default=2)
    ap.add_argument("--local", nargs="*", help="parquet files already on disk, newest first, named like 2026-Q3")
    a = ap.parse_args()
    parts, quarters = [], []
    if a.local:
        for p in a.local:
            base = os.path.basename(p).split(".")[0]
            y, q = base.split("-Q")
            quarters.append((int(y), int(q)))
            parts.append(read_tiles(p))
    else:
        found = newest_quarters(a.quarters)
        if not found:
            sys.exit("no Ookla mobile files found")
        for y, q, u in found:
            fn = f"ookla-{y}-Q{q}.parquet"
            print("download", u, flush=True)
            subprocess.run(["curl", "-sS", "-L", "-f", "-m", "1200", "-o", fn, u], check=True)
            quarters.append((y, q))
            parts.append(read_tiles(fn))
            os.remove(fn)
    write(combine(parts), a.out, quarters)


if __name__ == "__main__":
    main()
