#!/usr/bin/env python3
"""Verify the Kolorium catalog: markers, books, KIT_PRESETS, anchor values, file sync."""
import json, re, sys
from pathlib import Path

ROOT = Path("C:/Users/PC/Desktop/kolorium")
errors = []
warnings = []

# ---- 1. Load markers_authentic.json ----
mk = json.loads((ROOT / "scripts" / "markers_authentic.json").read_text(encoding="utf-8"))
markers = mk["markers"]
print(f"Markers in JSON: {len(markers)}")
if len(markers) < 1500:
    errors.append(f"Marker count {len(markers)} < 1500")

# ---- 2. Load books_authentic.json ----
bk = json.loads((ROOT / "scripts" / "books_authentic.json").read_text(encoding="utf-8"))
books = bk["books"]
print(f"Books in JSON: {len(books)}")
if len(books) < 3000:
    errors.append(f"Book count {len(books)} < 3000")

# ---- 3. Anchor values ----
hex_re = re.compile(r"^#[0-9A-Fa-f]{6}$")
anchor = {
    ("GuangNa", "600"): "#FFFFFF",
    ("GuangNa", "601"): "#002FA7",
    ("GuangNa", "611"): "#1C1B20",
}
found_anchor = {}
for m in markers:
    b, c, n, h, d = m
    if (b, c) in anchor:
        found_anchor[(b, c)] = h
for (b, c), expected in anchor.items():
    actual = found_anchor.get((b, c))
    if actual != expected:
        errors.append(f"Anchor {b} {c}: expected {expected}, got {actual}")
    else:
        print(f"  Anchor OK: {b} {c} = {actual}")

# ---- 4. All markers have valid hex ----
bad_hex = [m for m in markers if not hex_re.match(m[3])]
if bad_hex:
    errors.append(f"{len(bad_hex)} markers with invalid hex: {bad_hex[:5]}")

# ---- 5. All markers have name and code ----
bad_marker = [m for m in markers if not m[1] or not m[2]]
if bad_marker:
    errors.append(f"{len(bad_marker)} markers missing code or name")

# ---- 6. Books valid ----
bad_book = [b for b in books if not b.get("titleIntl") or not b.get("series")]
if bad_book:
    errors.append(f"{len(bad_book)} books missing title or series")

# ---- 7. KIT_PRESETS ----
kits = mk.get("kit_presets", [])
print(f"Kit presets: {len(kits)}")
if not kits:
    errors.append("No KIT_PRESETS found")
kit_brands = {k["brand"] for k in kits}
marker_brands = {m[0] for m in markers}
missing_kits = marker_brands - kit_brands
if missing_kits:
    warnings.append(f"Brands without kit presets: {missing_kits}")

# ---- 8. Brands list ----
brands = mk.get("brands", [])
print(f"Brands: {len(brands)}")
brand_codes = {b["code"] if isinstance(b, dict) else b for b in brands}
missing_brands = marker_brands - brand_codes
if missing_brands:
    errors.append(f"Brands in markers but not in brands list: {missing_brands}")

# ---- 9. db.js vs www/db.js identical ----
db_root = (ROOT / "db.js").read_text(encoding="utf-8")
db_www = (ROOT / "www" / "db.js").read_text(encoding="utf-8")
if db_root != db_www:
    errors.append("db.js and www/db.js differ")
else:
    print("db.js == www/db.js: OK")

# ---- 10. app.js vs www/app.js identical ----
app_root = (ROOT / "app.js").read_text(encoding="utf-8")
app_www = (ROOT / "www" / "app.js").read_text(encoding="utf-8")
if app_root != app_www:
    errors.append("app.js and www/app.js differ")
else:
    print("app.js == www/app.js: OK")

# ---- 11. sw.js CACHE_NAME v23 ----
sw_root = (ROOT / "sw.js").read_text(encoding="utf-8")
sw_www = (ROOT / "www" / "sw.js").read_text(encoding="utf-8")
if 'kolorium-static-v23' not in sw_root:
    errors.append("sw.js CACHE_NAME not v23")
if 'kolorium-static-v23' not in sw_www:
    errors.append("www/sw.js CACHE_NAME not v23")
if sw_root != sw_www:
    errors.append("sw.js and www/sw.js differ")
print("sw.js CACHE_NAME v23: OK" if 'kolorium-static-v23' in sw_root else "sw.js CACHE_NAME: FAIL")

# ---- 12. KIT_PRESETS in db.js ----
if "KIT_PRESETS" not in db_root:
    errors.append("KIT_PRESETS not found in db.js")
else:
    print("KIT_PRESETS in db.js: OK")

# ---- 13. getKitPresets in db.js export ----
if "getKitPresets" not in db_root:
    errors.append("getKitPresets not exported from db.js")
else:
    print("getKitPresets exported: OK")

# ---- 14. Preset button code in app.js ----
if "kit-preset-pill" not in app_root:
    warnings.append("kit-preset-pill class not found in app.js")
else:
    print("Kit preset buttons in app.js: OK")

# ---- Summary ----
if errors:
    print("=" * 50)
    print(f"VERIFICATION FAILED: {len(errors)} error(s)")
    for e in errors:
        print(f"  ! {e}")
    sys.exit(1)
else:
    print("=" * 50)
    print("VERIFICATION PASSED")
    if warnings:
        print(f"Warnings: {len(warnings)}")
        for w in warnings:
            print(f"  * {w}")
    sys.exit(0)
