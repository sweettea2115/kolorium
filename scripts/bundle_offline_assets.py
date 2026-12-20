#!/usr/bin/env python3
"""Embed the marker/book CSV catalogs and optionally fetch reusable covers."""

import argparse
import concurrent.futures
import csv
import json
import os
import re
import urllib.parse
import urllib.request


ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(ROOT, "db.js")
SW_PATH = os.path.join(ROOT, "sw.js")
MARKERS_PATH = os.path.join(ROOT, "scripts", "markers_full.csv")
BOOKS_PATH = os.path.join(ROOT, "scripts", "books_full.csv")
COVERS_DIR = os.path.join(ROOT, "assets", "covers")
REQUEST_TIMEOUT_SECONDS = 4
MAX_COVER_BYTES = 5 * 1024 * 1024
POPULAR_BOOK_LIMIT = 25
ALLOWED_LICENSES = {
    "cc0",
    "cc0 1.0",
    "public domain",
    "public domain mark",
}


def read_csv(path, expected_fields):
    with open(path, "rb") as source:
        content = source.read()
    text = None
    for encoding in ("utf-8-sig", "cp1251"):
        try:
            text = content.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    if text is None:
        raise UnicodeError("Could not decode {}".format(path))
    reader = csv.DictReader(text.splitlines())
    if reader.fieldnames != expected_fields:
        raise ValueError("Unexpected CSV headers in {}: {!r}".format(path, reader.fieldnames))
    return list(reader)


def valid_image(data):
    if len(data) <= 2048:
        return False
    return (
        data.startswith(b"\xff\xd8")
        or data.startswith(b"\x89PNG\r\n\x1a\n")
        or (data.startswith(b"RIFF") and data[8:12] == b"WEBP")
    )


def get_json(url):
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "Kolorium Offline Catalog/1.0 (public-domain covers only)"},
    )
    with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
        return json.loads(response.read().decode("utf-8"))


def find_public_domain_cover(book):
    title = (book.get("title_intl") or book.get("title_ru") or "").strip()
    if not title:
        return None
    query = urllib.parse.urlencode({
        "action": "query",
        "generator": "search",
        "gsrsearch": 'filetype:bitmap "{}" cover'.format(title),
        "gsrlimit": "5",
        "prop": "imageinfo",
        "iiprop": "url|extmetadata",
        "iiurlwidth": "360",
        "format": "json",
    })
    try:
        result = get_json("https://commons.wikimedia.org/w/api.php?" + query)
    except Exception:
        return None
    pages = result.get("query", {}).get("pages", {})
    for page in pages.values():
        image_info = (page.get("imageinfo") or [{}])[0]
        metadata = image_info.get("extmetadata") or {}
        license_name = str((metadata.get("LicenseShortName") or {}).get("value", "")).strip().lower()
        if license_name not in ALLOWED_LICENSES:
            continue
        url = image_info.get("thumburl") or image_info.get("url")
        if url:
            return url
    return None


def download_cover(book):
    identifier = str(book.get("id", ""))
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,100}", identifier):
        return None
    path = os.path.join(COVERS_DIR, identifier + ".jpg")
    if os.path.isfile(path):
        with open(path, "rb") as cover:
            if valid_image(cover.read()):
                return "./assets/covers/{}.jpg".format(identifier)
    image_url = find_public_domain_cover(book)
    if not image_url:
        return None
    request = urllib.request.Request(
        image_url,
        headers={"User-Agent": "Kolorium Offline Catalog/1.0 (public-domain covers only)"},
    )
    try:
        with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            if response.status < 200 or response.status >= 300:
                return None
            data = response.read(MAX_COVER_BYTES + 1)
        if len(data) > MAX_COVER_BYTES or not valid_image(data):
            return None
        os.makedirs(COVERS_DIR, exist_ok=True)
        with open(path, "wb") as cover:
            cover.write(data)
        return "./assets/covers/{}.jpg".format(identifier)
    except Exception:
        return None


def unique_markers(rows):
    seen = set()
    result = []
    for row in rows:
        brand = row["brand"].strip()
        code = row["code"].strip()
        hex_color = row["hex"].strip().upper()
        if not brand or not code or not re.fullmatch(r"#[0-9A-F]{6}", hex_color):
            raise ValueError("Invalid marker CSV row: {!r}".format(row.get("id")))
        key = (brand.casefold(), code.casefold())
        if key in seen:
            continue
        seen.add(key)
        result.append({
            "id": row["id"].strip(),
            "brand": brand,
            "code": code,
            "name": row["name"].strip(),
            "nameEn": row["name_en"].strip(),
            "hex": hex_color,
        })
    return result


def unique_books(rows):
    seen = set()
    result = []
    for row in rows:
        identifier = row["id"].strip()
        title_ru = row["title_ru"].strip()
        title_intl = row["title_intl"].strip()
        pages = int(row["total_pages"])
        if not identifier or not title_ru or not title_intl or not 1 <= pages <= 300:
            raise ValueError("Invalid book CSV row: {!r}".format(identifier))
        if identifier in seen:
            continue
        seen.add(identifier)
        result.append({
            "id": identifier,
            "series": row["series"].strip(),
            "seriesIntl": row["series_intl"].strip(),
            "titleRu": title_ru,
            "titleIntl": title_intl,
            "totalPages": pages,
            "coverUrl": "",
        })
    return result


def replace_generated_data(db_text, markers, books):
    start = "  // Generated from scripts/books_full.csv and scripts/markers_full.csv.\n"
    end = "  OFFLINE_BOOK_ROWS.forEach(function (row) {"
    start_index = db_text.find(start)
    end_index = db_text.find(end, start_index)
    if start_index < 0 or end_index < 0:
        raise ValueError("Offline data insertion points are missing from db.js.")
    marker_json = json.dumps(markers, ensure_ascii=False, separators=(",", ":"))
    book_json = json.dumps(books, ensure_ascii=False, separators=(",", ":"))
    generated = (
        start
        + "  const OFFLINE_MARKER_ROWS = "
        + marker_json
        + ";\n  const OFFLINE_BOOK_ROWS = "
        + book_json
        + ";\n"
    )
    return db_text[:start_index] + generated + db_text[end_index:]


def update_service_worker(sw_text, cover_paths):
    match = re.search(r"const APP_ASSETS = \[[^\]]*\];", sw_text)
    if not match:
        raise ValueError("Could not find APP_ASSETS in sw.js.")
    assets = [
        "./",
        "./index.html",
        "./style.css",
        "./db.js",
        "./i18n.js",
        "./cloud.js",
        "./app.js",
        "./manifest.json",
    ]
    assets.extend(sorted(set(cover_paths)))
    replacement = "const APP_ASSETS = " + json.dumps(assets, ensure_ascii=False) + ";"
    return sw_text[:match.start()] + replacement + sw_text[match.end():]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--skip-covers",
        action="store_true",
        help="embed offline catalogs without making Wikimedia Commons requests",
    )
    args = parser.parse_args()

    marker_rows = read_csv(
        MARKERS_PATH, ["id", "brand", "code", "name", "name_en", "hex"]
    )
    book_rows = read_csv(
        BOOKS_PATH,
        ["id", "series", "series_intl", "title_ru", "title_intl", "total_pages", "cover_url"],
    )
    markers = unique_markers(marker_rows)
    books = unique_books(book_rows)

    if not args.skip_covers and books:
        candidates = books[:POPULAR_BOOK_LIMIT]
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
            cover_results = list(executor.map(download_cover, candidates))
        for book, cover_path in zip(candidates, cover_results):
            if cover_path:
                next(item for item in books if item["id"] == book["id"])["coverUrl"] = cover_path

    db_text = open(DB_PATH, "r", encoding="utf-8").read()
    with open(DB_PATH, "w", encoding="utf-8", newline="") as output:
        output.write(replace_generated_data(db_text, markers, books))

    cover_paths = [
        "./assets/covers/" + name
        for name in os.listdir(COVERS_DIR)
        if name.lower().endswith(".jpg")
    ] if os.path.isdir(COVERS_DIR) else []
    sw_text = open(SW_PATH, "r", encoding="utf-8").read()
    with open(SW_PATH, "w", encoding="utf-8", newline="") as output:
        output.write(update_service_worker(sw_text, cover_paths))

    print("Embedded {} unique markers and {} unique books.".format(len(markers), len(books)))
    print("Bundled {} locally cached, license-eligible cover images.".format(len(cover_paths)))


if __name__ == "__main__":
    main()
