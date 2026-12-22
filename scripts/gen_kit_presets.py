import json

with open("scripts/markers_authentic.json") as f:
    data = json.load(f)

by_brand = {}
for m in data["markers"]:
    by_brand.setdefault(m[0], []).append(m)

kits = []
copic_codes = [m[1] for m in by_brand.get("Copic", [])]
kits.append({"brand": "Copic", "size": 36, "title": "Copic Ciao 36", "codes": copic_codes[:36]})
kits.append({"brand": "Copic", "size": 72, "title": "Copic Sketch 72", "codes": copic_codes[:72]})
kits.append({"brand": "Copic", "size": 144, "title": "Copic Sketch 144", "codes": copic_codes[:144]})
kits.append({"brand": "Copic", "size": 358, "title": "Copic Sketch 358", "codes": copic_codes[:358]})

ohuhu_codes = [m[1] for m in by_brand.get("Ohuhu", [])]
kits.append({"brand": "Ohuhu", "size": 24, "title": "Ohuhu 24", "codes": ohuhu_codes[:24]})
kits.append({"brand": "Ohuhu", "size": 48, "title": "Ohuhu 48", "codes": ohuhu_codes[:48]})
kits.append({"brand": "Ohuhu", "size": 72, "title": "Ohuhu 72", "codes": ohuhu_codes[:72]})
kits.append({"brand": "Ohuhu", "size": 120, "title": "Ohuhu 120", "codes": ohuhu_codes[:120]})
kits.append({"brand": "Ohuhu", "size": 240, "title": "Ohuhu 240", "codes": ohuhu_codes[:240]})
kits.append({"brand": "Ohuhu", "size": 400, "title": "Ohuhu 400", "codes": ohuhu_codes[:400]})
kits.append({"brand": "Ohuhu", "size": 639, "title": "Ohuhu 639", "codes": ohuhu_codes[:639]})

guangna_codes = [m[1] for m in by_brand.get("GuangNa", [])]
kits.append({"brand": "GuangNa", "size": 60, "title": "GuangNa 60", "codes": guangna_codes[:60]})
kits.append({"brand": "GuangNa", "size": 120, "title": "GuangNa 120", "codes": guangna_codes[:120]})
kits.append({"brand": "GuangNa", "size": 240, "title": "GuangNa 240", "codes": guangna_codes[:240]})

languo_codes = [m[1] for m in by_brand.get("Languo", [])]
kits.append({"brand": "Languo", "size": 60, "title": "Languo 60", "codes": languo_codes[:60]})
kits.append({"brand": "Languo", "size": 120, "title": "Languo 120", "codes": languo_codes[:120]})
kits.append({"brand": "Languo", "size": 240, "title": "Languo 240", "codes": languo_codes[:240]})
kits.append({"brand": "Languo", "size": 324, "title": "Languo 324", "codes": languo_codes[:324]})

pc_codes = [m[1] for m in by_brand.get("Prismacolor", [])]
kits.append({"brand": "Prismacolor", "size": 48, "title": "Prismacolor 48", "codes": pc_codes[:48]})
kits.append({"brand": "Prismacolor", "size": 72, "title": "Prismacolor 72", "codes": pc_codes[:72]})
kits.append({"brand": "Prismacolor", "size": 150, "title": "Prismacolor 150", "codes": pc_codes[:150]})

# Verify
missing = []
for kit in kits:
    valid = set(m[1] for m in by_brand.get(kit["brand"], []))
    for code in kit["codes"]:
        if code not in valid:
            missing.append((kit["brand"], kit["size"], code))
if missing:
    print("MISSING:", missing[:5])
else:
    print("All codes verified:", len(kits), "kits")

# Write JS
out = ["const KIT_PRESETS = ["]
for kit in kits:
    codes_str = ", ".join('"' + c + '"' for c in kit["codes"])
    out.append('  { brand: "%s", size: %d, title: "%s", codes: [%s] },' % (kit["brand"], kit["size"], kit["title"], codes_str))
out.append("];")
out.append("")
open("scripts/kit_presets_new.js", "w", encoding="utf-8").write("\n".join(out))
print("Written scripts/kit_presets_new.js")
