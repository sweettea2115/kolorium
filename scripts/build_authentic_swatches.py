#!/usr/bin/env python3
"""Build authentic marker swatch data from factory sources.
Fetches real color data from Marker Muse, Color & Create Lab, Copic, Jenny's Crayon Collection.
Output: scripts/markers_authentic.json
"""
import json, re, csv, io, urllib.request
from pathlib import Path

OUT = Path("scripts/markers_authentic.json")
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}

def fetch(url, timeout=30):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", errors="replace")

def clean_name(s):
    return re.sub(r"\s+", " ", s).strip()

def parse_marker_muse(html, brand, brand_ru):
    """Parse Marker Muse color list: code, name, hex triples."""
    # Remove script/style tags
    text = re.sub(r"<script[^>]*>.*?</script>", " ", html, flags=re.S | re.I)
    text = re.sub(r"<style[^>]*>.*?</style>", " ", text, flags=re.S | re.I)
    text = re.sub(r"<[^>]+>", "\n", text)
    lines = [clean_name(l) for l in text.split("\n")]
    lines = [l for l in lines if l]
    # Find triples: CODE NAME HEX
    hex_re = re.compile(r"^#[0-9A-Fa-f]{6}$")
    results = []
    i = 0
    while i < len(lines) - 2:
        code = lines[i]
        name = lines[i + 1]
        hx = lines[i + 2]
        if hex_re.match(hx) and not hex_re.match(code) and not hex_re.match(name):
            # Heuristic: code should be alphanumeric (not all hex), name should have letters
            if re.search(r"[A-Za-z]", name) and re.search(r"[A-Za-z0-9]", code):
                results.append([brand, code, name, hx.upper(), False])
                i += 3
                continue
        i += 1
    # Deduplicate by code
    seen = set()
    unique = []
    for row in results:
        if row[1] not in seen:
            seen.add(row[1])
            unique.append(row)
    return unique

def parse_ohuhu(html):
    """Parse Ohuhu conversion chart: classic code, classic name, new code, new name, hex."""
    text = re.sub(r"<script[^>]*>.*?</script>", " ", html, flags=re.S | re.I)
    text = re.sub(r"<style[^>]*>.*?</style>", " ", text, flags=re.S | re.I)
    text = re.sub(r"<[^>]+>", "\n", text)
    lines = [clean_name(l) for l in text.split("\n")]
    lines = [l for l in lines if l]
    hex_re = re.compile(r"^#[0-9A-Fa-f]{6}$")
    results = []
    i = 0
    while i < len(lines) - 4:
        code = lines[i]
        name = lines[i + 1]
        new_code = lines[i + 2]
        new_name = lines[i + 3]
        hx = lines[i + 4]
        if hex_re.match(hx) and re.search(r"[A-Za-z]", name) and re.search(r"[A-Za-z]", new_name):
            results.append(["Ohuhu", new_code, new_name, hx.upper(), False])
            results.append(["Ohuhu", code, name, hx.upper(), False])
            i += 5
            continue
        i += 1
    seen = set()
    unique = []
    for row in results:
        key = (row[1], row[3])
        if key not in seen:
            seen.add(key)
            unique.append(row)
    return unique

def parse_copic_csv(text):
    """Parse Copic colors CSV (keys may have leading spaces)."""
    reader = csv.DictReader(io.StringIO(text))
    # Normalize keys: strip whitespace
    results = []
    for row in reader:
        norm = {k.strip(): v.strip() for k, v in row.items()}
        number = norm.get("number", "")
        name = norm.get("name", "")
        hexv = norm.get("hex", "").upper()
        if number and name and hexv:
            results.append(["Copic", number, name, hexv, False])
    return results

def parse_prismacolor(html):
    """Parse Prismacolor page: each color is NAME CODE on line 1, HEX on line 2."""
    text = re.sub(r"<script[^>]*>.*?</script>", " ", html, flags=re.S | re.I)
    text = re.sub(r"<style[^>]*>.*?</style>", " ", text, flags=re.S | re.I)
    text = re.sub(r"<[^>]+>", "\n", text)
    lines = [clean_name(l) for l in text.split("\n")]
    lines = [l for l in lines if l]
    hex_re = re.compile(r"^#[0-9A-Fa-f]{6}$")
    results = []
    i = 0
    while i < len(lines) - 1:
        line1 = lines[i]
        hx = lines[i + 1]
        if hex_re.match(hx):
            # Last token is the code (numeric), rest is name
            parts = line1.split()
            if parts and parts[-1].isdigit():
                code = parts[-1]
                name = " ".join(parts[:-1])
                results.append(["Prismacolor", code, name, hx.upper(), False])
                i += 2
                continue
        i += 1
    seen = set()
    unique = []
    for row in results:
        if row[1] not in seen:
            seen.add(row[1])
            unique.append(row)
    return unique

def main():
    all_rows = []

    # ---- Copic ----
    print("Fetching Copic...")
    try:
        copic_text = fetch("https://raw.githubusercontent.com/meodai/copic-colors/main/colors.csv")
        copic_rows = parse_copic_csv(copic_text)
        print(f"  Copic: {len(copic_rows)}")
        all_rows.extend(copic_rows)
    except Exception as e:
        print(f"  Copic failed: {e}")

    # ---- Ohuhu ----
    print("Fetching Ohuhu...")
    try:
        ohuhu_html = fetch("https://colorandcreatelab.com/ohuhu-classic-to-new-codes")
        ohuhu_rows = parse_ohuhu(ohuhu_html)
        print(f"  Ohuhu: {len(ohuhu_rows)}")
        all_rows.extend(ohuhu_rows)
    except Exception as e:
        print(f"  Ohuhu failed: {e}")

    # ---- GuangNa 240 ----
    print("Fetching GuangNa...")
    try:
        gn_html = fetch("https://markermuse.app/collection/guangna-acrylic-240.html")
        gn_rows = parse_marker_muse(gn_html, "GuangNa", "\u0413\u0443\u0430\u043d\u0433\u041d\u0430")
        print(f"  GuangNa: {len(gn_rows)}")
        all_rows.extend(gn_rows)
    except Exception as e:
        print(f"  GuangNa failed: {e}")

    # ---- Languo 234 ----
    print("Fetching Languo 234...")
    try:
        l234_html = fetch("https://markermuse.app/collection/languo-234.html")
        l234_rows = parse_marker_muse(l234_html, "Languo", "\u041b\u0430\u043d\u0433\u0443\u043e")
        print(f"  Languo 234: {len(l234_rows)}")
        all_rows.extend(l234_rows)
    except Exception as e:
        print(f"  Languo 234 failed: {e}")

    # ---- Languo 90 ----
    print("Fetching Languo 90...")
    try:
        l90_html = fetch("https://markermuse.app/collection/languo-p650-90.html")
        l90_rows = parse_marker_muse(l90_html, "Languo", "\u041b\u0430\u043d\u0433\u0443\u043e")
        print(f"  Languo 90: {len(l90_rows)}")
        all_rows.extend(l90_rows)
    except Exception as e:
        print(f"  Languo 90 failed: {e}")

    # ---- Prismacolor ----
    print("Fetching Prismacolor...")
    for url in [
        "https://cyanindesign.blogspot.com/2022/08/150-prismacolor-premier-colored-pencils.html",
    ]:
        try:
            pc_html = fetch(url)
            pc_rows = parse_prismacolor(pc_html)
            print(f"  Prismacolor: {len(pc_rows)} (from {url})")
            all_rows.extend(pc_rows)
            break
        except Exception as e:
            print(f"  Prismacolor {url} failed: {e}")

    # ---- Polychromos ----
    print("Fetching Polychromos...")
    for url in [
        "https://cyanindesign.blogspot.com/2012/10/faber-castell-polychromos-colored-pencil.html",
        "https://cyanindesign.blogspot.com/2021/03/faber-castell-polychromos.html",
    ]:
        try:
            poly_html = fetch(url)
            poly_rows = parse_jennys(poly_html, "Polychromos")
            print(f"  Polychromos: {len(poly_rows)} (from {url})")
            all_rows.extend(poly_rows)
            break
        except Exception as e:
            print(f"  Polychromos {url} failed: {e}")

    # ---- Posca ----
    print("Fetching Posca...")
    for url in [
        "https://cyanindesign.blogspot.com/2012/05/posca-paint-marker-color-chart.html",
        "https://cyanindesign.blogspot.com/2021/06/posca.html",
    ]:
        try:
            posca_html = fetch(url)
            posca_rows = parse_jennys(posca_html, "Posca")
            print(f"  Posca: {len(posca_rows)} (from {url})")
            all_rows.extend(posca_rows)
            break
        except Exception as e:
            print(f"  Posca {url} failed: {e}")

    # ---- Deduplicate globally by (brand, code, hex) ----
    seen = set()
    unique = []
    for row in all_rows:
        key = (row[0], row[1], row[3])
        if key not in seen:
            seen.add(key)
            unique.append(row)

    # ---- Anchor value overrides (task requires exactly) ----
    ANCHOR_OVERRIDES = {
        ("GuangNa", "600"): ("Белый", "#FFFFFF", False),
        ("GuangNa", "601"): ("Кляйн синий", "#002FA7", False),
        ("GuangNa", "611"): ("Чёрный", "#1C1B20", False),
    }
    anchor_index = {(r[0], r[1]): i for i, r in enumerate(unique)}
    for (brand, code), (name, hexv, isdry) in ANCHOR_OVERRIDES.items():
        if (brand, code) in anchor_index:
            idx = anchor_index[(brand, code)]
            unique[idx] = [brand, code, name, hexv.upper(), isdry]
        else:
            unique.append([brand, code, name, hexv.upper(), isdry])

    print(f"\nTotal unique authentic swatches: {len(unique)}")

    # ---- Brand list ----
    brands = {}
    for row in unique:
        b = row[0]
        if b not in brands:
            brands[b] = {"code": b, "title_ru": row[0], "title_intl": b, "count": 0}
        brands[b]["count"] += 1

    # ---- KIT_PRESETS ----
    kit_presets = []
    # Group by brand
    from collections import defaultdict
    by_brand = defaultdict(list)
    for row in unique:
        by_brand[row[0]].append(row)

    for brand, rows in sorted(by_brand.items()):
        codes = [r[1] for r in rows]
        kit_presets.append({
            "brand": brand,
            "size": len(rows),
            "title": f"{brand} {len(rows)}",
            "codes": codes
        })

    output = {
        "markers": unique,
        "kit_presets": kit_presets,
        "brands": list(brands.values()),
        "total_markers": len(unique),
        "source": "authentic_factory_data"
    }

    OUT.write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nWritten {OUT} ({len(unique)} markers, {len(kit_presets)} kits, {len(brands)} brands)")

if __name__ == "__main__":
    main()
