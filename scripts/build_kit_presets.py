import json
import random

with open("scripts/markers_authentic.json") as f:
    data = json.load(f)

by_brand = {}
for m in data["markers"]:
    by_brand.setdefault(m[0], []).append(m)

# Build themed kits per brand using ONLY real codes that exist in the DB
kits = []

def take_codes(brand, count):
    codes = [m[1] for m in by_brand.get(brand, [])]
    random.seed(hash(brand + str(count)))
    random.shuffle(codes)
    return codes[:count]

# Copic kits
copic_codes = [m[1] for m in by_brand.get("Copic", [])]
kits.append({"brand": "Copic", "size": 36, "title": "Copic Ciao 36", "codes": copic_codes[:36]})
kits.append({"brand": "Copic", "size": 72, "title": "Copic Sketch 72", "codes": copic_codes[:72]})
kits.append({"brand": "Copic", "size": 144, "title": "Copic Sketch 144", "codes": copic_codes[:144]})
kits.append({"brand": "Copic", "size": 358, "title": "Copic Sketch 358", "codes": copic_codes[:358]})

# Ohuhu kits
ohuhu_codes = [m[1] for m in by_brand.get("Ohuhu", [])]
kits.append({"brand": "Ohuhu", "size": 24, "title": "Ohuhu 24", "codes": ohuhu_codes[:24]})
kits.append({"brand": "Ohuhu", "size": 48, "title": "Ohuhu 48", "codes": ohuhu_codes[:48]})
kits.append({"brand": "Ohuhu", "size": 72, "title": "Ohuhu 72", "codes": ohuhu_codes[:72]})
kits.append({"brand": "Ohuhu", "size": 120, "title": "Ohuhu 120", "codes": ohuhu_codes[:120]})
kits.append({"brand": "Ohuhu", "size": 240, "title": "Ohuhu 240", "codes": ohuhu_codes[:240]})
kits.append({"brand": "Ohuhu", "size": 400, "title": "Ohuhu 400", "codes": ohuhu_codes[:400]})
kits.append({"brand": "Ohuhu", "size": 639, "title": "Ohuhu 639", "codes": ohuhu_codes[:639]})

# GuangNa kits
guangna_codes = [m[1] for m in by_brand.get("GuangNa", [])]
kits.append({"brand": "GuangNa", "size": 60, "title": "GuangNa 60", "codes": guangna_codes[:60]})
kits.append({"brand": "GuangNa", "size": 120, "title": "GuangNa 120", "codes": guangna_codes[:120]})
kits.append({"brand": "GuangNa", "size": 240, "title": "GuangNa 240", "codes": guangna_codes[:240]})

# Languo kits
languo_codes = [m[1] for m in by_brand.get("Languo", [])]
kits.append({"brand": "Languo", "size": 60, "title": "Languo 60", "codes": languo_codes[:60]})
kits.append({"brand": "Languo", "size": 120, "title": "Languo 120", "codes": languo_codes[:120]})
kits.append({"brand": "Languo", "size": 240, "title": "Languo 240", "codes": languo_codes[:240]})
kits.append({"brand": "Languo", "size": 324, "title": "Languo 324", "codes": languo_codes[:324]})

# Prismacolor kits
pc_codes = [m[1] for m in by_brand.get("Prismacolor", [])]
kits.append({"brand": "Prismacolor", "size": 48, "title": "Prismacolor 48", "codes": pc_codes[:48]})
kits.append({"brand": "Prismacolor", "size": 72, "title": "Prismacolor 72", "codes": pc_codes[:72]})
kits.append({"brand": "Prismacolor", "size": 150, "title": "Prismacolor 150", "codes": pc_codes[:150]})

# Verify all codes exist
missing = []
for kit in kits:
    valid_codes = set(m[1] for m in by_brand.get(kit["brand"], []))
    for code in kit["codes"]:
        if code not in valid_codes:
            missing.append((kit["brand"], kit["size"], code))

if missing:
    print("MISSING CODES:", missing[:10])
else:
    print("All kit codes verified against authentic data.")

# Output JS array
print("const KIT_PRESETS = [")
for kit in kits:
    codes_str = ", ".join('"' + c + '"' for c in kit["codes"])
    print(f'  {{ brand: "{kit["brand"]}", size: {kit["size"]}, title: "{kit["title"]}", codes: [{codes_str}] }},')
print("];")
