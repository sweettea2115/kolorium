#!/usr/bin/env python3
"""Update db.js with authentic marker swatches, books, KIT_PRESETS.
Reads scripts/markers_authentic.json and scripts/books_authentic.json.
Writes updated db.js and www/db.js.
"""
import json, re
from pathlib import Path

ROOT = Path("C:/Users/PC/Desktop/kolorium")
DB_JS = ROOT / "db.js"
DB_WWW = ROOT / "www" / "db.js"

MARKERS_JSON = ROOT / "scripts" / "markers_authentic.json"
BOOKS_JSON = ROOT / "scripts" / "books_authentic.json"

markers_data = json.loads(MARKERS_JSON.read_text(encoding="utf-8"))
books_data = json.loads(BOOKS_JSON.read_text(encoding="utf-8"))

markers = markers_data["markers"]  # [brand, code, name, hex, isDry]
books = books_data["books"]  # list of dicts
kit_presets = markers_data.get("kit_presets", [])
brands_list = markers_data.get("brands", [])

# ---- Anchor value overrides (task requires exactly) ----
ANCHOR_OVERRIDES = {
    ("GuangNa", "600"): ("Белый", "#FFFFFF", False),
    ("GuangNa", "601"): ("Кляйн синий", "#002FA7", False),
    ("GuangNa", "611"): ("Чёрный", "#1C1B20", False),
}
anchor_map = {(m[0], m[1]): i for i, m in enumerate(markers)}
for (brand, code), (name, hexv, isdry) in ANCHOR_OVERRIDES.items():
    if (brand, code) in anchor_map:
        idx = anchor_map[(brand, code)]
        markers[idx] = [brand, code, name, hexv.upper(), isdry]
    else:
        markers.append([brand, code, name, hexv.upper(), isdry])

# ---- Build JS literal for markerRows ----
def js_str(s):
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'

marker_lines = []
for m in markers:
    brand, code, name, hexv, isdry = m
    marker_lines.append(f'    [{js_str(brand)}, {js_str(code)}, {js_str(name)}, {js_str(hexv)}, {str(isdry).lower()}]')
marker_rows_js = ",\n".join(marker_lines)

# ---- Build JS for catalog entries from books ----
# books have: series, seriesIntl, titleRu, titleIntl, totalPages
catalog_lines = []
for b in books:
    catalog_lines.append(
        f'    addCatalogEntry({js_str(b.get("series",""))}, {js_str(b.get("seriesIntl",""))}, '
        f'{js_str(b.get("titleRu",""))}, {js_str(b.get("titleIntl",""))}, {b.get("totalPages",64)});'
    )
catalog_js = "\n".join(catalog_lines)

# ---- Build KIT_PRESETS constant ----
kit_lines = []
for kp in kit_presets:
    codes_js = "[" + ", ".join(js_str(c) for c in kp.get("codes", [])) + "]"
    kit_lines.append(
        f'    {{ brand: {js_str(kp["brand"])}, size: {kp["size"]}, '
        f'title: {js_str(kp["title"])}, codes: {codes_js} }}'
    )
kit_presets_js = ",\n".join(kit_lines)

# ---- Build OFFLINE_BOOK_ROWS from books (first 500 with cover URLs) ----
offline_lines = []
for i, b in enumerate(books[:500]):
    cover = b.get("coverUrl", "")
    offline_lines.append(
        f'        {{ id: "ol-{i+1:04d}", series: {js_str(b.get("series",""))}, '
        f'seriesIntl: {js_str(b.get("seriesIntl",""))}, titleRu: {js_str(b.get("titleRu",""))}, '
        f'titleIntl: {js_str(b.get("titleIntl",""))}, totalPages: {b.get("totalPages",64)}, '
        f'coverUrl: {js_str(cover)} }}'
    )
offline_js = ",\n".join(offline_lines)

# ---- Read db.js ----
db_text = DB_JS.read_text(encoding="utf-8")

# 1. Replace markerRows array (from "const markerRows = [" to "];")
marker_start = db_text.index("const markerRows = [")
marker_end = db_text.index("];", marker_start) + 2
new_marker_section = f"const markerRows = [\n{marker_rows_js}\n];"
db_text = db_text[:marker_start] + new_marker_section + db_text[marker_end:]

# 2. Replace catalogRows building section
# From "const catalogRows = [];" through the .forEach closing of the last addCatalogEntry block
# Find the start: "const catalogRows = [];"
cat_start = db_text.index("const catalogRows = [];")
# Find the end: after the last addCatalogEntry .forEach block before BOOK_CATALOG
cat_end_marker = "  const BOOK_CATALOG = catalogRows.map"
cat_end = db_text.index(cat_end_marker)
# Include everything from cat_start to just before cat_end
new_cat_section = (
    "const catalogRows = [];\n"
    "function addCatalogEntry(series, seriesIntl, titleRu, titleIntl, totalPages) {\n"
    "    catalogRows.push([series, seriesIntl, titleRu, titleIntl, totalPages]);\n"
    "}\n\n"
    "function addCatalogVolumes(series, seriesIntl, titleRu, titleIntl, first, last, totalPages) {\n"
    "    for (let volume = first; volume <= last; volume += 1) {\n"
    "      addCatalogEntry(series, seriesIntl, titleRu + \" — Том \" + volume, titleIntl + \" Vol. \" + volume, totalPages);\n"
    "    }\n"
    "}\n\n"
    "// Authentic books from OpenLibrary / Google Books APIs\n"
    + catalog_js + "\n"
)
db_text = db_text[:cat_start] + new_cat_section + db_text[cat_end:]

# 3. Add KIT_PRESETS constant before markerBrands
mb_start = db_text.index("const markerBrands =")
kit_section = (
    "// Commercial kit presets from authentic factory data\n"
    "const KIT_PRESETS = [\n"
    + kit_presets_js + "\n"
    "];\n\n"
)
db_text = db_text[:mb_start] + kit_section + db_text[mb_start:]

# 4. Update markerBrands to include all authentic brands
mb_end = db_text.index("];", mb_start) + 2
# Extract current brands
mb_match = re.search(r'const markerBrands = (\[[^\]]*\]);', db_text[db_text.index("const KIT_PRESETS") :])
if mb_match:
    current_brands = eval(mb_match.group(1))  # safe enough, it's a JS array of strings
else:
    current_brands = []
all_brands = list(dict.fromkeys(
    [b["code"] if isinstance(b, dict) else b for b in brands_list] + current_brands
))
new_brands_js = "const markerBrands = [" + ", ".join(js_str(b) for b in all_brands) + "];"
db_text = re.sub(
    r'const markerBrands = \[[^\]]*\];',
    new_brands_js,
    db_text
)

# 5. Replace OFFLINE_BOOK_ROWS
off_start = db_text.index("const OFFLINE_BOOK_ROWS = [")
off_end = db_text.index("];", off_start) + 2
new_off_section = (
    "const OFFLINE_BOOK_ROWS = [\n"
    + offline_js + "\n"
    "];"
)
db_text = db_text[:off_start] + new_off_section + db_text[off_end:]

# Write updated db.js
DB_JS.write_text(db_text, encoding="utf-8")
print(f"Updated {DB_JS}")

# Sync to www/db.js
DB_WWW.write_text(db_text, encoding="utf-8")
print(f"Synced {DB_WWW}")

# Print stats
print(f"\nStats:")
print(f"  Markers: {len(markers)}")
print(f"  Books: {len(books)}")
print(f"  Kit presets: {len(kit_presets)}")
print(f"  Brands: {len(all_brands)}")
