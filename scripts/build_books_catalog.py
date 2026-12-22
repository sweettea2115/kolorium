#!/usr/bin/env python3
"""Build authentic coloring-book catalog from OpenLibrary and Google Books APIs.
Output: scripts/books_authentic.json
"""
import json, time, urllib.request, urllib.parse
from pathlib import Path

OUT = Path("scripts/books_authentic.json")
UA = {"User-Agent": "Mozilla/5.0 (KOLORIUM catalog builder)"}

def fetch_json(url, timeout=30):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", errors="replace"))

def clean(s):
    if not s:
        return ""
    return re.sub(r"\s+", " ", s).strip()

import re

def openlibrary_search(query, limit=100, max_offset=900):
    """Search OpenLibrary for coloring books, paginating through results."""
    books = []
    for offset in range(0, max_offset, limit):
        params = urllib.parse.urlencode({
            "q": query,
            "limit": limit,
            "offset": offset,
            "fields": "key,title,author_name,first_publish_year,number_of_pages_median,subject,publisher"
        })
        url = f"https://openlibrary.org/search.json?{params}"
        try:
            data = fetch_json(url)
            docs = data.get("docs", [])
            if not docs:
                break
            for doc in docs:
                title = clean(doc.get("title", ""))
                if not title:
                    continue
                pages = doc.get("number_of_pages_median") or 64
                try:
                    pages = int(pages)
                except (ValueError, TypeError):
                    pages = 64
                books.append({
                    "titleIntl": title,
                    "titleRu": title,
                    "seriesIntl": "OpenLibrary",
                    "series": "OpenLibrary",
                    "totalPages": pages,
                    "source": "openlibrary"
                })
            time.sleep(0.3)
        except Exception as e:
            print(f"  OpenLibrary offset {offset} failed: {e}")
            break
    return books

def google_books_search(query, max_results=40, max_offset=360):
    """Search Google Books for coloring books."""
    books = []
    for start in range(0, max_offset, max_results):
        params = urllib.parse.urlencode({
            "q": query,
            "maxResults": max_results,
            "startIndex": start
        })
        url = f"https://www.googleapis.com/books/v1/volumes?{params}"
        try:
            data = fetch_json(url)
            items = data.get("items", [])
            if not items:
                break
            for item in items:
                vi = item.get("volumeInfo", {})
                title = clean(vi.get("title", ""))
                if not title:
                    continue
                pages = vi.get("pageCount", 64)
                try:
                    pages = int(pages)
                except (ValueError, TypeError):
                    pages = 64
                books.append({
                    "titleIntl": title,
                    "titleRu": title,
                    "seriesIntl": "GoogleBooks",
                    "series": "GoogleBooks",
                    "totalPages": pages,
                    "source": "googlebooks"
                })
            time.sleep(0.3)
        except Exception as e:
            print(f"  GoogleBooks start {start} failed: {e}")
            break
    return books

def main():
    all_books = []

    # OpenLibrary searches
    ol_queries = [
        "coloring book", "colouring book", "mandala coloring",
        "adult coloring book", "children coloring book",
        "anime coloring book", "manga coloring book",
        "disney coloring book", "superhero coloring book",
        "animal coloring book", "flower coloring book",
        "fantasy coloring book", "geometric coloring book",
        "zendoodle coloring book", "paint by number book"
    ]

    for q in ol_queries:
        print(f"OpenLibrary: '{q}' ...")
        books = openlibrary_search(q, limit=100, max_offset=500)
        print(f"  {len(books)} books")
        all_books.extend(books)

    # Google Books searches
    gb_queries = [
        "coloring book", "colouring book", "mandala coloring book",
        "adult coloring book", "anime coloring book",
        "disney coloring book", "animal coloring book",
        "flower coloring book", "fantasy coloring book"
    ]

    for q in gb_queries:
        print(f"GoogleBooks: '{q}' ...")
        books = google_books_search(q, max_results=40, max_offset=200)
        print(f"  {len(books)} books")
        all_books.extend(books)

    # Deduplicate by title
    seen = set()
    unique = []
    for b in all_books:
        key = b["titleIntl"].lower()
        if key not in seen:
            seen.add(key)
            unique.append(b)

    print(f"\nTotal unique books: {len(unique)}")

    # Enrich series names based on title keywords
    for b in unique:
        t = b["titleIntl"].lower()
        if any(w in t for w in ["disney", "mickey", "minnie", "frozen", "moana"]):
            b["series_intl"] = "Disney"
            b["series"] = "\u0414\u0438\u0437\u043d\u0435\u0439"
        elif any(w in t for w in ["mandala", "zen", "zendoodle"]):
            b["series_intl"] = "Mandala Coloring"
            b["series"] = "\u041c\u0430\u043d\u0434\u0430\u043b\u0430"
        elif any(w in t for w in ["anime", "manga"]):
            b["series_intl"] = "Anime Coloring"
            b["series"] = "\u0410\u043d\u0438\u043c\u0435"
        elif any(w in t for w in ["superhero", "marvel", "dc "]):
            b["series_intl"] = "Superhero Coloring"
            b["series"] = "\u0421\u0443\u043f\u0435\u0440\u0433\u0435\u0440\u043e\u0438"
        elif any(w in t for w in ["animal", "cat", "dog", "horse"]):
            b["series_intl"] = "Animal Coloring"
            b["series"] = "\u0416\u0438\u0432\u043e\u0442\u043d\u044b\u0435"
        elif any(w in t for w in ["flower", "garden", "nature"]):
            b["series_intl"] = "Nature Coloring"
            b["series"] = "\u041f\u0440\u0438\u0440\u043e\u0434\u0430"
        else:
            b["series_intl"] = "Coloring Books"
            b["series"] = "\u041a\u0440\u0430\u0441\u043a\u0438-\u043a\u043d\u0438\u0433\u0438"

    output = {
        "books": unique,
        "total_books": len(unique),
        "source": "authentic_openlibrary_googlebooks"
    }

    OUT.write_text(json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Written {OUT} ({len(unique)} books)")

if __name__ == "__main__":
    main()
