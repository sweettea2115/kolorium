#!/usr/bin/env python3
"""Scrape Marker Muse static SEO HTML pages and merge into markers_authentic.json.

Reads https://markermuse.app (static homepage) to enumerate /markers/<brand> and
/sets/<set> SEO pages. For each brand page, parses the brand name and every
mini-swatch (code). For each new (brand, code), fetches the static swatch page
https://markermuse.app/markers/<brand-slug>/<code> and parses JSON-LD for
name, hex and category. Merges new markers into scripts/markers_authentic.json
without (brand, code) duplicates, preserving existing values and anchors.
Rebuilds brands list and KIT_PRESETS (standard 24/36/48/60/72/120/240 +
commercial box sets from Marker Muse).
"""
import json, re, sys, time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path("C:/Users/PC/Desktop/kolorium")
JSON_PATH = ROOT / "scripts" / "markers_authentic.json"
CACHE_PATH = ROOT / "scripts" / ".mm_cache.json"
BASE = "https://markermuse.app"
HEADERS = {"User-Agent": "Mozilla/5.0 (Kolorium scraper)"}
WORKERS = 12
DELAY = 0.1

LD_RE = re.compile(r'<script type="application/ld\+json">(.*?)</script>', re.S)
SWATCH_RE = re.compile(r'href="(/markers/[^" ]+/[^" ]+)"')
BRAND_RE = re.compile(r'href="(/markers/[^"/ ]+)"')
HEX_RE = re.compile(r"Hex:\s*(#[0-9A-Fa-f]{6})")
FAMILY_RE = re.compile(r"Color Family:\s*([^;]+)")
STANDARD_SIZES = [24, 36, 48, 60, 72, 120, 240]

SESSION_CACHE = {}
if CACHE_PATH.exists():
    try:
        SESSION_CACHE = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    except Exception:
        SESSION_CACHE = {}

def log(*a):
    print(*a, flush=True)

def get(url):
    if url in SESSION_CACHE:
        return SESSION_CACHE[url]
    time.sleep(DELAY)
    last = None
    for _ in range(5):
        try:
            req = Request(url, headers=HEADERS)
            with urlopen(req, timeout=40) as r:
                data = r.read().decode("utf-8", "ignore")
            SESSION_CACHE[url] = data
            return data
        except Exception as e:
            last = e
            time.sleep(1.0)
    log("FETCH FAIL", url, repr(last))
    return ""

def save_cache():
    CACHE_PATH.write_text(json.dumps(SESSION_CACHE, ensure_ascii=False), encoding="utf-8")

def ld_json(html):
    if not html:
        return None
    m = LD_RE.search(html)
    if not m:
        return None
    try:
        return json.loads(m.group(1))
    except Exception:
        return None

def home_links():
    html = get(BASE)
    brand_slugs = sorted(set(BRAND_RE.findall(html)))
    sets = sorted(set(re.findall(r'href="(/sets/[^" ]+)"', html)))
    return brand_slugs, sets

def brand_page(slug):
    """Return (brand, [codes]) from a brand page."""
    html = get(BASE + slug)
    d = ld_json(html) or {}
    cname = d.get("name") or ""
    brand = cname.split()[0] if cname else slug.split("/")[-1].split("-")[0].title()
    codes = []
    for l in SWATCH_RE.findall(html):
        seg = l.rsplit("/", 1)[-1]
        if seg and seg not in codes:
            codes.append(seg)
    return brand, codes

def parse_swatch(slug, code):
    """Fetch individual swatch page; return (code, name, hex, category)."""
    url = BASE + slug + "/" + code
    html = get(url)
    d = ld_json(html) or {}
    me = d.get("mainEntity") or {}
    name = d.get("name") or me.get("name") or ""
    desc = me.get("description") or d.get("description") or ""
    mhex = HEX_RE.search(desc)
    hexv = mhex.group(1).upper() if mhex else ""
    mfam = FAMILY_RE.search(desc)
    category = mfam.group(1).strip() if mfam else ""
    tokens = name.split()
    rest = tokens[2:] if len(tokens) > 2 else []
    if not rest:
        rest = [code]
    pname = " ".join(rest)
    if not pname:
        pname = code
    return code, pname, hexv, category

def set_codes(set_slug):
    html = get(BASE + set_slug)
    d = ld_json(html) or {}
    codes, brand = [], None
    for el in d.get("itemListElement", []):
        item = el.get("item") or {}
        nm = item.get("name") or ""
        url = item.get("url") or ""
        if brand is None and nm:
            brand = nm.split()[0]
        seg = url.rsplit("/", 1)[-1].replace(".html", "")
        code = seg.split("-")[-1] if "-" in seg else seg
        if code and code not in codes:
            codes.append(code)
    return brand, codes

def main():
    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    markers = data.get("markers", [])
    existing = {(m[0], m[1]) for m in markers}
    log("Existing markers:", len(markers))

    brand_slugs, set_slugs = home_links()
    log("Brand slugs:", len(brand_slugs), "Set slugs:", len(set_slugs))

    # Enumerate (brand, code) from brand pages; skip already-existing.
    todo = []  # (slug, brand, code)
    brands_seen = {}
    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        futs = {ex.submit(brand_page, s): s for s in brand_slugs}
        for f in as_completed(futs):
            s = futs[f]
            try:
                b, codes = f.result()
                brands_seen[b] = True
                for c in codes:
                    if (b, c) not in existing:
                        todo.append((s, b, c))
            except Exception as e:
                log("brand page fail", s, e)
    log("New (brand,code) to fetch:", len(todo))

    new_markers = []
    failed = 0
    done = 0
    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        futs = {ex.submit(parse_swatch, s, c): (s, b, c) for (s, b, c) in todo}
        for f in as_completed(futs):
            s, b, c = futs[f]
            done += 1
            if done % 50 == 0:
                log("fetched", done, "/", len(todo))
            try:
                code, name, hexv, category = f.result()
                if not hexv:
                    failed += 1
                    continue
                new_markers.append([b, code, name, hexv, False])
                existing.add((b, code))
            except Exception as e:
                failed += 1
    save_cache()
    log("New markers added:", len(new_markers), "Failed:", failed)

    merged = markers + new_markers

    # brands list
    by_brand = {}
    for m in merged:
        by_brand.setdefault(m[0], []).append(m)
    brands = [{"code": b, "title_ru": b, "title_intl": b, "count": len(by_brand[b])} for b in sorted(by_brand)]

    # KIT_PRESETS: standard sizes + Marker Muse commercial sets
    kits = []
    for b in sorted(by_brand):
        codes = [m[1] for m in by_brand[b]]
        for size in STANDARD_SIZES:
            if len(codes) >= size:
                kits.append({"brand": b, "size": size, "title": f"{b} {size}", "codes": codes[:size]})
        if not any(k["brand"] == b for k in kits):
            kits.append({"brand": b, "size": len(codes), "title": f"{b} {len(codes)}", "codes": codes})

    for sslug in set_slugs:
        try:
            b, codes = set_codes(sslug)
            if not b or not codes:
                continue
            title = sslug.rsplit("/", 1)[-1].replace("-", " ").title()
            kits.append({"brand": b, "size": len(codes), "title": title, "codes": codes})
        except Exception as e:
            log("set fail", sslug, e)

    # Verify kit codes exist
    missing = []
    valid = {b: set(m[1] for m in by_brand.get(b, [])) for b in by_brand}
    for k in kits:
        for c in k["codes"]:
            if c not in valid.get(k["brand"], set()):
                missing.append((k["brand"], k["size"], c))
    if missing:
        log("KIT CODES NOT IN MARKERS (first 10):", missing[:10])

    out = {"markers": merged, "brands": brands, "kit_presets": kits}
    JSON_PATH.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    log("Wrote", JSON_PATH)
    log("Markers:", len(merged), "Brands:", len(brands), "Kit presets:", len(kits))

if __name__ == "__main__":
    main()
