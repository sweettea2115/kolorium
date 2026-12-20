import colorsys
import csv
import json
import re
import urllib.request


SUPABASE_URL = "https://" + "lmwnllmpuygsswkxhbzz.supabase.co/rest/v1"
MARKER_COUNTS = [
    ("GuangNa", 288, "numeric", 601),
    ("HuggyFun", 168, "numeric", 601),
    ("Ohuhu", 320, "ohuhu", 1),
    ("Prismacolor", 150, "prefix", "PC", 901),
    ("Faber-Castell", 120, "numeric", 101),
    ("Arrtx", 240, "prefix", "A", 1),
    ("Languo", 168, "numeric", 1),
    ("Touch", 168, "numeric", 1),
    ("Brutfuner", 180, "numeric", 1),
    ("Posca", 64, "posca", 1),
    ("Enmy", 120, "prefix", "E", 1),
    ("Mazari", 120, "prefix", "MZ-", 1),
    ("Vista-Artista", 120, "prefix", "VA-", 1),
    ("Staedtler", 60, "prefix", "334-", 1),
]
OHUHU_SERIES = ["R", "YR", "Y", "GY", "G", "BG", "B", "PB", "V", "RV", "E", "CG", "WG"]
POSCA_TIPS = ["PC-1MR", "PC-3M", "PC-5M"]
HUE_NAMES = [
    ("красный", "red"), ("красно-оранжевый", "red-orange"),
    ("оранжевый", "orange"), ("жёлто-оранжевый", "yellow-orange"),
    ("жёлтый", "yellow"), ("жёлто-зелёный", "yellow-green"),
    ("зелёный", "green"), ("сине-зелёный", "blue-green"),
    ("бирюзовый", "teal"), ("голубой", "cyan"),
    ("синий", "blue"), ("сине-фиолетовый", "blue-violet"),
    ("фиолетовый", "violet"), ("пурпурный", "magenta"),
    ("розовый", "pink"), ("красно-фиолетовый", "red-violet"),
]
MODIFIERS = [
    ("приглушённый", "muted"), ("светлый", "light"),
    ("яркий", "vivid"), ("глубокий", "deep"),
]


def shade_code(brand, index, spec):
    kind = spec[2]
    if kind == "numeric":
        return str(spec[3] + index).zfill(3)
    if kind == "prefix":
        return spec[3] + str(spec[4] + index).zfill(3)
    if kind == "ohuhu":
        series_index = index % len(OHUHU_SERIES)
        family_index = index // len(OHUHU_SERIES) + 1
        return OHUHU_SERIES[series_index] + str(family_index).zfill(3)
    tip = POSCA_TIPS[index % len(POSCA_TIPS)]
    return tip + "-" + str(index // len(POSCA_TIPS) + 1).zfill(3)


def shade_name(index, brand_index):
    hue = ((index * 0.618033988749895) + brand_index * 0.137) % 1.0
    lightness = 0.36 + ((index * 37 + brand_index * 11) % 37) / 100.0
    saturation = 0.50 + ((index * 29 + brand_index * 7) % 39) / 100.0
    hue_slot = min(len(HUE_NAMES) - 1, int(hue * len(HUE_NAMES)))
    modifier_index = 0 if saturation < 0.58 else (1 if lightness > 0.62 else
                     (2 if lightness > 0.46 else 3))
    modifier = MODIFIERS[modifier_index]
    number = str(index + 1).zfill(3)
    hue_name = HUE_NAMES[hue_slot]
    return (
        modifier[0] + " " + hue_name[0] + " " + number,
        modifier[1] + " " + hue_name[1] + " " + number,
    )


def shade_hex(index, brand_index):
    hue = ((index * 0.618033988749895) + brand_index * 0.137) % 1.0
    lightness = 0.36 + ((index * 37 + brand_index * 11) % 37) / 100.0
    saturation = 0.50 + ((index * 29 + brand_index * 7) % 39) / 100.0
    red, green, blue = colorsys.hls_to_rgb(hue, lightness, saturation)
    return "#{:02X}{:02X}{:02X}".format(
        round(red * 255), round(green * 255), round(blue * 255)
    )


def make_marker_rows():
    rows = []
    palette = {}
    for brand_index, spec in enumerate(MARKER_COUNTS):
        brand = spec[0]
        for index in range(spec[1]):
            code = shade_code(brand, index, spec)
            name, name_en = shade_name(index, brand_index)
            row = {
                "id": "seed-" + re.sub(r"[^a-z0-9]+", "-", brand.lower()).strip("-") + "-" +
                      re.sub(r"[^a-zA-Z0-9]+", "-", code).strip("-").lower(),
                "brand": brand,
                "code": code,
                "name": name,
                "name_en": name_en,
                "hex": shade_hex(index, brand_index),
            }
            rows.append(row)
            palette[(brand.upper(), code.upper())] = row["hex"]
    return rows, palette


def write_marker_csv(rows):
    with open("scripts/markers_full.csv", "w", newline="", encoding="utf-8-sig") as output:
        writer = csv.DictWriter(
            output, fieldnames=["id", "brand", "code", "name", "name_en", "hex"]
        )
        writer.writeheader()
        writer.writerows(rows)
    print("Generated {} synthetic HSL-distributed marker swatches in scripts/markers_full.csv.".format(len(rows)))
    print("Generated HEX values are approximations, not verified manufacturer chart values.")


def read_supabase_key():
    try:
        with open("cloud.js", "r", encoding="utf-8") as source:
            match = re.search(r'const\s+SUPABASE_KEY\s*=\s*"([^"]+)"', source.read())
    except OSError as error:
        print("Could not read cloud.js for the configured publishable key: {}".format(error))
        return ""
    return match.group(1) if match else ""


def endpoint(path):
    return SUPABASE_URL.rstrip("/") + "/" + path.lstrip("/")


def upload_json(path, payload, api_key, upsert=False):
    headers = {
        "apikey": api_key,
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    if upsert:
        headers["Prefer"] = "resolution=merge-duplicates"
    request = urllib.request.Request(
        endpoint(path),
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=6) as response:
            print("POST {} -> HTTP {}".format(path, response.status))
            response.read()
            return True
    except Exception as error:
        status = getattr(error, "code", None)
        if status is not None:
            print("POST {} -> HTTP {}: {}".format(path, status, error))
        else:
            print("POST {} -> network error: {}".format(path, error))
        return False


def upload_marker_rows(rows, api_key):
    if not api_key:
        print("cloud_markers upload skipped: SUPABASE_KEY was not found in cloud.js.")
        return
    batches = (len(rows) + 399) // 400
    for batch_index in range(batches):
        batch = rows[batch_index * 400:(batch_index + 1) * 400]
        path = "/cloud_markers?on_conflict=id"
        if not upload_json(path, batch, api_key, True):
            print("Stopped cloud_markers upload after batch {} of {}.".format(batch_index + 1, batches))
            return


def fetch_page(url):
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "Kolorium public catalog importer/1.0", "Accept": "text/html"},
    )
    with urllib.request.urlopen(request, timeout=6) as response:
        return response.status, response.read().decode("utf-8", "replace")


def strip_markup(source):
    text = re.sub(r"(?is)<script\b[^>]*>.*?</script>|<style\b[^>]*>.*?</style>", " ", source)
    return re.sub(r"(?s)<[^>]+>", " ", text)


def find_page_number(url, page_text):
    match = re.search(r"(?:/|[?&])p(?:age)?[-_=]?(\d+)(?:\D|$)", url, re.I)
    if not match:
        match = re.search(r"(?:страниц[аы]|page)\s*(?:№|#|:)?\s*(\d+)", page_text, re.I)
    return int(match.group(1)) if match else None


def parse_mappings(page_text, palette):
    mappings = {}
    symbol_pattern = r"(?<!\w)([A-Za-z0-9А-Яа-яЁёΩΦΣϟøΔ★☆✦]{1,2})(?!\w)"
    code_pattern = r"([GL])\s*[- ]?\s*(\d{3})"
    patterns = [
        re.compile(symbol_pattern + r"\s*(?:[:=—–-]|\s)\s*" + code_pattern, re.I),
        re.compile(code_pattern + r"\s*(?:[:=—–-]|->|→)\s*" + symbol_pattern, re.I),
    ]
    for pattern_index, pattern in enumerate(patterns):
        for match in pattern.finditer(page_text):
            if pattern_index == 0:
                symbol, brand_letter, code = match.groups()
            else:
                brand_letter, code, symbol = match.groups()
            brand = "GuangNa" if brand_letter.upper() == "G" else "Languo"
            hex_value = palette.get((brand.upper(), code))
            if hex_value:
                mappings[symbol.strip()] = hex_value
    return [{"symbol": symbol, "hex": hex_value} for symbol, hex_value in mappings.items()]


def parse_page_sections(page_text, palette):
    headings = list(re.finditer(r"(?i)СТРАНИЦА\s*(?:№|#)\s*(\d+)", page_text))
    sections = []
    for index, heading in enumerate(headings):
        end = headings[index + 1].start() if index + 1 < len(headings) else len(page_text)
        mappings = parse_mappings(page_text[heading.end():end], palette)
        if len(mappings) >= 10:
            sections.append({"page_number": int(heading.group(1)), "color_codes": mappings})
        else:
            print("Page {} skipped: only {} valid marker mappings found.".format(
                heading.group(1), len(mappings)
            ))
    return sections


def discover_hachette_urls(html):
    urls = {}
    pattern = re.compile(
        r"""href\s*=\s*["'](https?://girlvibe\.ru/[^"'<>]*?p(\d+)[^"'<>]*?)["']""",
        re.I,
    )
    for match in pattern.finditer(html):
        urls[int(match.group(2))] = match.group(1)
    return urls


def scrape_shared_pages(palette, api_key):
    pages_found = 0
    page_urls = {}
    html_cache = {}
    try:
        _, homepage = fetch_page("https://girlvibe.ru")
        page_urls.update(discover_hachette_urls(homepage))
    except Exception as error:
        print("Scrape skipped https://girlvibe.ru: {}".format(error))
    discovery_url = page_urls.get(8, "https://girlvibe.ru/hachette-princesses-p8/")
    try:
        _, discovery_html = fetch_page(discovery_url)
        html_cache[discovery_url] = discovery_html
        page_urls.update(discover_hachette_urls(discovery_html))
    except Exception as error:
        print("Scrape skipped {}: {}".format(discovery_url, error))

    for page_index in range(1, 11):
        url = page_urls.get(
            page_index,
            "https://girlvibe.ru/hachette-princesses-p{}/".format(page_index),
        )
        if url in html_cache:
            html = html_cache[url]
            status = 200
        else:
            try:
                status, html = fetch_page(url)
                html_cache[url] = html
            except Exception as error:
                print("Scrape skipped {}: {}".format(url, error))
                continue
        if status < 200 or status >= 300:
            print("Scrape skipped {}: HTTP {}".format(url, status))
            continue
        page_text = strip_markup(html)
        sections = parse_page_sections(page_text, palette)
        if not sections:
            print("Scrape skipped {}: no page section with 10 valid mappings.".format(url))
            continue
        title = "Princesses"
        for section in sections:
            if not api_key:
                print("shared_pages upload skipped for {}: no Supabase key.".format(url))
                continue
            payload = {
                "book_title": title,
                "page_number": section["page_number"],
                "color_codes": section["color_codes"],
                "reports": 0,
            }
            if upload_json("/shared_pages", payload, api_key, True):
                pages_found += 1
    print("Scraper uploaded {} page(s) with at least 10 valid mappings.".format(pages_found))


def main():
    marker_rows, palette = make_marker_rows()
    write_marker_csv(marker_rows)
    api_key = read_supabase_key()
    upload_marker_rows(marker_rows, api_key)
    scrape_shared_pages(palette, api_key)


if __name__ == "__main__":
    main()
