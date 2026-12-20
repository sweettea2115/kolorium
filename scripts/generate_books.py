import csv
import json
import time
import urllib.parse
import urllib.request


OUTPUT_PATH = "scripts/books_full.csv"
OPENLIBRARY_LOOKUP_LIMIT = 18
OPENLIBRARY_TIMEOUT_SECONDS = 3

books = []
seen_titles = set()


def add_book(series, series_intl, title_ru, title_intl, pages=80):
    key = (title_ru.casefold(), title_intl.casefold())
    if key in seen_titles:
        return
    seen_titles.add(key)
    books.append({
        "id": "book-{:04d}".format(len(books) + 1),
        "series": series,
        "series_intl": series_intl,
        "title_ru": title_ru,
        "title_intl": title_intl,
        "total_pages": pages,
        "cover_url": "",
    })


def add_volumes(series, series_intl, title_ru, title_intl, count, pages=100):
    for volume in range(1, count + 1):
        add_book(
            series,
            series_intl,
            "{} — Том {}".format(title_ru, volume),
            "{} Vol. {}".format(title_intl, volume),
            pages,
        )


def add_translated_titles(series, series_intl, pairs, pages=80):
    for title_ru, title_intl in pairs:
        add_book(series, series_intl, title_ru, title_intl, pages)


def add_hachette_catalog():
    series = "Disney Hachette"
    series_intl = "Disney Hachette"
    add_volumes(series, series_intl, "Большая классика Дисней", "Les Grands Classiques", 15)
    add_volumes(series, series_intl, "Герои и злодеи Дисней", "Héros & Méchants", 2)
    add_volumes(series, series_intl, "Принцессы Дисней", "Princesses", 3)
    add_volumes(series, series_intl, "Злодеи Дисней", "Méchants", 2)
    add_volumes(series, series_intl, "Малыши Дисней", "Babies", 2)
    add_volumes(series, series_intl, "Животные Дисней", "Animaux", 3)
    add_volumes(series, series_intl, "Любовь и романтика Дисней", "Love", 2)
    add_volumes(series, series_intl, "Витражи Дисней", "Vitraux", 3)
    add_volumes(series, series_intl, "Пейзажи Дисней", "Paysages", 2)
    add_volumes(series, series_intl, "Тромплёй Дисней", "Trompe-l'œil", 2)
    add_volumes(series, series_intl, "Портреты Дисней", "Portraits", 2)
    add_translated_titles(series, series_intl, [
        ("Лучшее от Дисней", "Best Of Disney"),
        ("Культовые сцены Дисней", "Scènes Cultes"),
        ("Винтажные постеры Дисней", "Affiches Vintage"),
        ("Рождество Дисней", "Noël Disney"),
        ("Хэллоуин Дисней", "Halloween Disney"),
    ])
    add_volumes(series, series_intl, "Мир Pixar", "Pixar", 5)
    add_translated_titles(series, series_intl, [
        ("Король Лев", "Le Roi Lion"),
        ("Лило и Стич", "Lilo & Stitch"),
        ("Холодное сердце", "La Reine des Neiges"),
        ("Алиса в Стране чудес", "Alice au Pays des Merveilles"),
        ("Красавица и Чудовище", "La Belle et la Bête"),
        ("Аладдин", "Aladdin"),
        ("Мулан", "Mulan"),
        ("Ваяна", "Vaiana"),
        ("Энканто", "Encanto"),
        ("История игрушек", "Toy Story"),
        ("Корпорация монстров", "Monstres & Cie"),
        ("Вверх", "Là-Haut"),
        ("Тайна Коко", "Coco"),
        ("Рататуй", "Ratatouille"),
        ("Головоломка", "Vice-Versa"),
        ("Тачки", "Cars"),
        ("Винни-Пух", "Winnie l'Ourson"),
        ("Бэмби", "Bambi"),
        ("Дамбо", "Dumbo"),
        ("Питер Пэн", "Peter Pan"),
        ("Русалочка", "La Petite Sirène"),
        ("Золушка", "Cendrillon"),
        ("Белоснежка", "Blanche-Neige"),
        ("Стич и Энджел", "Stitch & Angel"),
        ("Микки и друзья", "Mickey & Friends"),
    ], 100)


def add_comics_and_global_franchises():
    comics = ("Европейские комиксы", "European Comics")
    add_volumes(comics[0], comics[1], "Луни Тюнз", "Looney Tunes", 2)
    add_volumes(comics[0], comics[1], "Астерикс", "Astérix", 2)
    add_translated_titles(comics[0], comics[1], [
        ("Смурфики", "Les Schtroumpfs"),
        ("Тинтин", "Tintin"),
        ("Гарфилд", "Garfield"),
        ("Снупи", "Snoopy"),
        ("Хелло Китти", "Hello Kitty"),
        ("Скуби-Ду", "Scooby-Doo"),
        ("Том и Джерри", "Tom & Jerry"),
    ])
    screen = ("Кино и сериалы", "Movies & TV")
    add_volumes(screen[0], screen[1], "Гарри Поттер", "Harry Potter", 3, 100)
    add_translated_titles(screen[0], screen[1], [
        ("Фантастические твари", "Les Animaux Fantastiques"),
    ], 100)
    add_volumes(screen[0], screen[1], "Звёздные войны", "Star Wars", 3, 100)
    add_translated_titles(screen[0], screen[1], [
        ("Мандалорец", "The Mandalorian"),
    ], 100)
    add_volumes(screen[0], screen[1], "Марвел", "Marvel", 3, 100)
    add_translated_titles(screen[0], screen[1], [
        ("Человек-паук", "Spider-Man"),
        ("Бэтмен и герои DC", "Batman / DC"),
        ("Властелин колец", "Le Seigneur des Anneaux"),
        ("Игра престолов", "Game of Thrones"),
        ("Очень странные дела", "Stranger Things"),
        ("Уэнсдэй", "Wednesday"),
        ("Ведьмак", "The Witcher"),
        ("Ван-Пис", "One Piece"),
        ("Наруто", "Naruto"),
        ("Клинок, рассекающий демонов", "Demon Slayer"),
        ("Драконий жемчуг", "Dragon Ball"),
        ("Студия Гибли", "Studio Ghibli"),
    ], 100)
    add_translated_titles(screen[0], screen[1], [
        ("Хоббит", "The Hobbit"),
        ("Дом дракона", "House of the Dragon"),
        ("Ходячие мертвецы", "The Walking Dead"),
        ("Друзья", "Friends"),
    ], 100)
    add_volumes(screen[0], screen[1], "Миры Студии Гибли", "Studio Ghibli Worlds", 2, 100)
    add_translated_titles(screen[0], screen[1], [
        ("Унесённые призраками", "Spirited Away"),
        ("Мой сосед Тоторо", "My Neighbor Totoro"),
        ("Покемон", "Pokemon"),
        ("Легенда о Зельде", "The Legend of Zelda"),
        ("Майнкрафт", "Minecraft"),
        ("Киберпанк", "Cyberpunk"),
    ], 100)


def add_puzzle_and_mystery_series():
    color_quest = ("Color Quest", "Color Quest")
    add_translated_titles(color_quest[0], color_quest[1], [
        ("Color Quest: Животные", "Color Quest: Animals"),
        ("Color Quest: Города", "Color Quest: Cities"),
        ("Color Quest: Мифические существа", "Color Quest: Mythical Beasts"),
        ("Color Quest: Динозавры", "Color Quest: Dinosaurs"),
        ("Color Quest: Портреты", "Color Quest: Portraits"),
        ("Color Quest: Дикая природа", "Color Quest: Wild"),
        ("Color Quest: Океан", "Color Quest: Ocean"),
        ("Color Quest: Космос", "Color Quest: Space"),
        ("Color Quest: Знаменитые картины", "Color Quest: Famous Art"),
    ], 64)
    querkles = ("Кверклс", "Querkles")
    add_translated_titles(querkles[0], querkles[1], [
        ("Querkles: Иконы", "Querkles: Icons"),
        ("Querkles: Шедевры", "Querkles: Masterpieces"),
        ("Querkles: Животные", "Querkles: Animals"),
        ("Querkles: Кошки", "Querkles: Cats"),
        ("Querkles: Собаки", "Querkles: Dogs"),
    ], 64)
    spiroglyphics = ("Спироглифики", "Spiroglyphics")
    add_translated_titles(spiroglyphics[0], spiroglyphics[1], [
        ("Spiroglyphics: Музыка", "Spiroglyphics: Music"),
        ("Spiroglyphics: Животные", "Spiroglyphics: Animals"),
        ("Spiroglyphics: Кино", "Spiroglyphics: Movies"),
        ("Spiroglyphics: Города", "Spiroglyphics: Cities"),
    ], 64)
    mosaic = ("Мозаики-загадки MindWare", "MindWare Mystery Mosaics")
    add_volumes(mosaic[0], mosaic[1], "Мозаики-загадки", "Mystery Mosaics Book", 18, 32)


def add_russian_mystery_titles():
    series = ("Загадочные раскраски: Россия", "Russian Mystery Coloring")
    add_volumes(series[0], series[1], "Сверхъестественное", "Supernatural", 2, 80)
    add_translated_titles(series[0], series[1], [
        ("Гарри Поттер: Волшебный мир", "Harry Potter: Wizarding World"),
        ("Ведьмак: Дикая охота", "The Witcher: Wild Hunt"),
        ("Очень странные дела: Хоукинс", "Stranger Things: Hawkins"),
        ("Уэнсдэй: Академия Невермор", "Wednesday: Nevermore Academy"),
        ("Игра престолов: Семь королевств", "Game of Thrones: Seven Kingdoms"),
        ("Властелин колец: Средиземье", "The Lord of the Rings: Middle-earth"),
        ("Миры Миядзаки", "Miyazaki Worlds"),
        ("Клинок, рассекающий демонов", "Demon Slayer"),
        ("Наруто: Скрытый лист", "Naruto: Hidden Leaf"),
        ("Атака титанов", "Attack on Titan"),
        ("Геншин Импакт", "Genshin Impact"),
        ("Сейлор Мун", "Sailor Moon"),
        ("Гравити Фолз", "Gravity Falls"),
        ("Рик и Морти", "Rick and Morty"),
        ("Время приключений", "Adventure Time"),
        ("Шерлок", "Sherlock"),
        ("Доктор Кто", "Doctor Who"),
        ("Бриджертоны", "Bridgerton"),
        ("Дневники вампира", "The Vampire Diaries"),
        ("Волшебные витражи", "Magic Stained Glass"),
        ("Мистические животные", "Mystical Animals"),
    ], 80)


def add_dover_catalog():
    add_translated_titles("Dover раскраски по номерам", "Dover Color by Number", [
        ("Геометрическая раскраска по номерам", "Geometric Color by Number"),
        ("Creative Haven: Кошки — раскраска по номерам", "Creative Haven Cats Color by Number Coloring Book"),
        ("Creative Haven: Городские виды — раскраска по номерам", "Creative Haven City Sights Color by Number"),
        ("Creative Haven: Собаки — раскраска по номерам", "Creative Haven Dogs Color by Number Coloring Book"),
        ("Creative Haven: Бабочки — раскраска по номерам", "Creative Haven Butterflies Color by Number Coloring Book"),
        ("Creative Haven: Птицы — раскраска по номерам", "Creative Haven Birds Color by Number Coloring Book"),
        ("Creative Haven: Лошади — раскраска по номерам", "Creative Haven Horses Color by Number Coloring Book"),
        ("Creative Haven: Пейзажи Америки — раскраска по номерам", "Creative Haven American Landscapes Color by Number Coloring Book"),
        ("Морская жизнь — раскраска по номерам", "Sea Life Color By Numbers"),
        ("Хэллоуин — раскраска по номерам", "Halloween Color by Number"),
        ("Единороги — раскраска по номерам", "Unicorns Color by Number"),
        ("Динозавры — раскраска по номерам", "Dinosaurs Color by Number"),
        ("Рождество — раскраска по номерам", "Christmas Color by Number"),
    ], 64)


def add_additional_published_themes():
    art = ("Арт-загадки и витражи", "Art Mysteries & Stained Glass")
    add_translated_titles(art[0], art[1], [
        ("Волшебный лес: тайная раскраска", "Enchanted Forest Mystery Coloring"),
        ("Тайный сад: цветочная мозаика", "Secret Garden: Floral Mosaic"),
        ("Ботанические сады: загадка в цвете", "Botanical Gardens: Color Mystery"),
        ("Океанские глубины: мозаика", "Ocean Depths: Mosaic Coloring"),
        ("Драконы и легенды: цветовая загадка", "Dragons & Legends: Color Mystery"),
        ("Кошки и котята: мозаика", "Cats & Kittens: Mystery Mosaic"),
        ("Собаки и щенки: мозаика", "Dogs & Puppies: Mystery Mosaic"),
        ("Феи и волшебный лес", "Fairies & Magic Forest"),
        ("Космос и вселенная: цветовая загадка", "Space & Cosmos: Color Mystery"),
        ("Знаменитые картины: мозаика-загадка", "Famous Paintings: Mystery Mosaic"),
        ("Готика и тёмное фэнтези", "Gothic & Dark Fantasy"),
        ("Мандалы и дзен", "Mandalas & Zen"),
        ("Витражные мандалы", "Stained Glass Mandalas"),
        ("Цветочные фантазии", "Floral Fantasies"),
        ("Города мечты: мозаика", "Dream Cities: Mosaic Coloring"),
        ("Динозавры: доисторическая загадка", "Dinosaurs: Prehistoric Mystery"),
        ("Дикая природа: скрытая палитра", "Wildlife: Hidden Palette"),
        ("Птицы мира: цветовая мозаика", "Birds of the World: Color Mosaic"),
        ("Бабочки и сады", "Butterflies & Gardens"),
        ("Лошади: тайная раскраска", "Horses: Mystery Coloring"),
        ("Морские животные", "Sea Animals"),
        ("Лесные животные", "Forest Animals"),
        ("Тропические птицы", "Tropical Birds"),
        ("Сказочные замки", "Fairy-Tale Castles"),
        ("Мифы и легенды мира", "Myths & Legends of the World"),
        ("Пейзажи четырёх сезонов", "Landscapes of the Four Seasons"),
        ("Архитектурные чудеса", "Architectural Wonders"),
        ("Мировые достопримечательности", "World Landmarks"),
        ("Натюрморты: раскраска по номерам", "Still Life: Color by Number"),
        ("Портреты великих художников", "Portraits of Great Artists"),
    ], 64)
    add_translated_titles(art[0], art[1], [
        ("Волшебные витражи: цветы", "Magic Stained Glass: Flowers"),
        ("Волшебные витражи: животные", "Magic Stained Glass: Animals"),
        ("Волшебные витражи: птицы", "Magic Stained Glass: Birds"),
        ("Волшебные витражи: пейзажи", "Magic Stained Glass: Landscapes"),
        ("Волшебные витражи: мандалы", "Magic Stained Glass: Mandalas"),
        ("Волшебные витражи: сказки", "Magic Stained Glass: Fairy Tales"),
        ("Волшебные витражи: океан", "Magic Stained Glass: Ocean"),
        ("Волшебные витражи: космос", "Magic Stained Glass: Space"),
        ("Загадочные животные: лес", "Mystery Animals: Forest"),
        ("Загадочные животные: саванна", "Mystery Animals: Savanna"),
        ("Загадочные животные: океан", "Mystery Animals: Ocean"),
        ("Загадочные животные: джунгли", "Mystery Animals: Jungle"),
        ("Загадочные животные: полярный мир", "Mystery Animals: Polar World"),
        ("Загадочные животные: ферма", "Mystery Animals: Farm"),
        ("Загадочные животные: домашние питомцы", "Mystery Animals: Pets"),
        ("Загадочные животные: динозавры", "Mystery Animals: Dinosaurs"),
        ("Загадочные города: Европа", "Mystery Cities: Europe"),
        ("Загадочные города: Азия", "Mystery Cities: Asia"),
        ("Загадочные города: Америка", "Mystery Cities: America"),
        ("Загадочные города: старый свет", "Mystery Cities: Old World"),
        ("Загадочные города: ночные огни", "Mystery Cities: Night Lights"),
        ("Загадочные пейзажи: горы", "Mystery Landscapes: Mountains"),
        ("Загадочные пейзажи: побережье", "Mystery Landscapes: Coast"),
        ("Загадочные пейзажи: леса", "Mystery Landscapes: Forests"),
        ("Загадочные пейзажи: пустыни", "Mystery Landscapes: Deserts"),
        ("Загадочные пейзажи: острова", "Mystery Landscapes: Islands"),
        ("Загадочные картины: классика", "Mystery Paintings: Classics"),
        ("Загадочные картины: импрессионисты", "Mystery Paintings: Impressionists"),
        ("Загадочные картины: современное искусство", "Mystery Paintings: Modern Art"),
        ("Загадочные картины: музеи мира", "Mystery Paintings: World Museums"),
    ], 64)


def lookup_cover(book):
    params = urllib.parse.urlencode({
        "title": book["title_intl"],
        "limit": 1,
        "fields": "title,cover_i",
    })
    url = "https://openlibrary.org/search.json?" + params
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "Kolorium Catalog Generator/1.0"},
    )
    try:
        with urllib.request.urlopen(request, timeout=OPENLIBRARY_TIMEOUT_SECONDS) as response:
            result = json.loads(response.read().decode("utf-8"))
    except Exception as error:
        print("OpenLibrary lookup skipped for {!r}: {}".format(book["title_intl"], error))
        return ""
    docs = result.get("docs", [])
    if docs and docs[0].get("cover_i") and titles_match(book["title_intl"], docs[0].get("title", "")):
        return "https://covers.openlibrary.org/b/id/{}-M.jpg".format(docs[0]["cover_i"])
    return ""


def titles_match(query, result):
    query_key = "".join(char for char in query.casefold() if char.isalnum())
    result_key = "".join(char for char in result.casefold() if char.isalnum())
    if not query_key or not result_key:
        return False
    shorter = min(len(query_key), len(result_key))
    longer = max(len(query_key), len(result_key))
    return shorter / longer >= 0.65 and (query_key in result_key or result_key in query_key)


def add_optional_covers():
    hachette = [
        book for book in books
        if book["series_intl"] == "Disney Hachette" and
        ("Vol. 1" in book["title_intl"] or "Vol." not in book["title_intl"])
    ][:10]
    color_quest = [book for book in books if book["series_intl"] == "Color Quest"][:8]
    eligible = (hachette + color_quest)[:OPENLIBRARY_LOOKUP_LIMIT]
    found = 0
    for index, book in enumerate(eligible):
        book["cover_url"] = lookup_cover(book)
        if book["cover_url"]:
            found += 1
        if index + 1 < len(eligible):
            time.sleep(0.1)
    print("OpenLibrary cover URLs found: {} / {} attempted.".format(found, len(eligible)))


def write_catalog():
    fields = [
        "id", "series", "series_intl", "title_ru", "title_intl",
        "total_pages", "cover_url",
    ]
    with open(OUTPUT_PATH, "w", newline="", encoding="utf-8") as output:
        writer = csv.DictWriter(output, fieldnames=fields)
        writer.writeheader()
        writer.writerows(books)
    print("Wrote {} unique catalog rows to {}.".format(len(books), OUTPUT_PATH))


def main():
    add_hachette_catalog()
    add_comics_and_global_franchises()
    add_puzzle_and_mystery_series()
    add_russian_mystery_titles()
    add_dover_catalog()
    add_additional_published_themes()
    add_optional_covers()
    write_catalog()


if __name__ == "__main__":
    main()
