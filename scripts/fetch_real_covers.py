import csv
import concurrent.futures
import json
import os
import re
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request


ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV_PATH = os.path.join(ROOT, "scripts", "books_full.csv")
GENERATOR_PATH = os.path.join(ROOT, "scripts", "generate_books.py")
CSV_FIELDS = [
    "id", "series", "series_intl", "title_ru", "title_intl",
    "total_pages", "cover_url",
]
REQUEST_TIMEOUT_SECONDS = 3
STOP_WORDS = {
    "a", "an", "and", "book", "color", "coloring", "by", "the", "vol",
    "volume", "number", "of", "for", "les", "des", "de", "la", "le",
}
lookup_failure_count = 0
lookup_failure_samples = []
lookup_failure_lock = threading.Lock()


def ensure_catalog():
    if os.path.isfile(CSV_PATH):
        return
    print("Catalog CSV is missing; generating it first.")
    subprocess.run([sys.executable, GENERATOR_PATH], cwd=ROOT, check=True)
    if not os.path.isfile(CSV_PATH):
        raise FileNotFoundError("Catalog generator did not create scripts/books_full.csv.")


def title_tokens(value):
    words = re.findall(r"[a-z0-9]+", str(value or "").casefold())
    return [word for word in words if word not in STOP_WORDS and not word.isdigit()]


def title_matches(query, result):
    query_tokens = set(title_tokens(query))
    result_tokens = set(title_tokens(result))
    if not query_tokens or not result_tokens:
        return False
    if len(query_tokens) == 1:
        return next(iter(query_tokens)) in result_tokens
    return len(query_tokens.intersection(result_tokens)) / len(query_tokens) >= 0.65


def get_json(url):
    global lookup_failure_count
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "Kolorium Real Cover Fetcher/1.0"}
    )
    try:
        with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            if response.status < 200 or response.status >= 300:
                raise RuntimeError("HTTP {}".format(response.status))
            return json.loads(response.read().decode("utf-8"))
    except Exception as error:
        with lookup_failure_lock:
            lookup_failure_count += 1
            if len(lookup_failure_samples) < 3:
                lookup_failure_samples.append(str(error))
        return None


def google_books_cover(title):
    query = urllib.parse.urlencode({
        "q": "intitle:{} coloring book".format(title),
        "maxResults": "1",
        "fields": "items(volumeInfo(title,imageLinks(thumbnail,smallThumbnail)))",
    })
    result = get_json("https://www.googleapis.com/books/v1/volumes?" + query)
    items = result.get("items", []) if result else []
    if not items:
        return ""
    volume = items[0].get("volumeInfo", {})
    if not title_matches(title, volume.get("title", "")):
        return ""
    links = volume.get("imageLinks", {})
    cover = links.get("thumbnail") or links.get("smallThumbnail") or ""
    return cover.replace("http://", "https://", 1) if cover.startswith(("http://", "https://")) else ""


def openlibrary_cover(title):
    query = urllib.parse.urlencode({
        "title": title,
        "limit": "1",
        "fields": "title,cover_i",
    })
    result = get_json("https://openlibrary.org/search.json?" + query)
    docs = result.get("docs", []) if result else []
    if not docs or not docs[0].get("cover_i") or not title_matches(title, docs[0].get("title", "")):
        return ""
    return "https://covers.openlibrary.org/b/id/{}-M.jpg".format(docs[0]["cover_i"])


def fetch_cover(book):
    title = book.get("title_intl") or book.get("title_ru") or ""
    if not title.strip():
        return ""
    cover = google_books_cover(title)
    if cover:
        return cover
    return openlibrary_cover(title)


def main():
    ensure_catalog()
    with open(CSV_PATH, "r", newline="", encoding="utf-8-sig") as source:
        reader = csv.DictReader(source)
        if reader.fieldnames != CSV_FIELDS:
            raise ValueError("Unexpected catalog CSV headers: {!r}".format(reader.fieldnames))
        books = list(reader)

    found = 0
    tasks = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as executor:
        for index, book in enumerate(books):
            if book.get("cover_url", "").startswith(("http://", "https://")):
                continue
            tasks[executor.submit(fetch_cover, book)] = index
        processed = 0
        for task in concurrent.futures.as_completed(tasks):
            index = tasks[task]
            try:
                books[index]["cover_url"] = task.result()
            except Exception as error:
                print("Could not resolve {!r}: {}".format(books[index].get("title_intl", ""), error))
                books[index]["cover_url"] = ""
            processed += 1
            found = sum(1 for book in books if book.get("cover_url", "").startswith(("http://", "https://")))
            if processed % 25 == 0 or processed == len(tasks):
                print("Checked {}/{} books; {} cover URLs available.".format(processed, len(tasks), found))
            time.sleep(0.1)

    found = sum(1 for book in books if book.get("cover_url", "").startswith(("http://", "https://")))

    with open(CSV_PATH, "w", newline="", encoding="utf-8") as output:
        writer = csv.DictWriter(output, fieldnames=CSV_FIELDS)
        writer.writeheader()
        writer.writerows(books)
    if lookup_failure_count:
        print("Lookup requests failed: {}. Examples: {}".format(
            lookup_failure_count, "; ".join(lookup_failure_samples)))
    print("Updated {} catalog rows in {} ({} cover URLs).".format(len(books), CSV_PATH, found))


if __name__ == "__main__":
    main()
