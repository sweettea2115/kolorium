(function () {
  "use strict";

  const STORAGE_KEY = "KOLORIUM_DB_V1";
  const colorCodes = [
    { symbol: "1", hex: "#1E1E24" }, { symbol: "2", hex: "#F4F1EA" },
    { symbol: "3", hex: "#D62828" }, { symbol: "4", hex: "#F77F00" },
    { symbol: "a", hex: "#FCBF49" }, { symbol: "b", hex: "#2A9D8F" },
    { symbol: "Ω", hex: "#264653" }, { symbol: "Φ", hex: "#6A4C93" },
    { symbol: "Σ", hex: "#8AC926" }, { symbol: "ϟ", hex: "#FF595E" },
    { symbol: "ø", hex: "#6D597A" }, { symbol: "Δ", hex: "#B56576" }
  ];

  const markerRows = [
    ["GuangNa", "601", "Чёрный", "#202126", true], ["GuangNa", "603", "Тёплый серый", "#8A817C", true],
    ["GuangNa", "611", "Пудровый розовый", "#E8A6A1", true], ["GuangNa", "639", "Алый", "#D62828", true],
    ["GuangNa", "644", "Оранжевый", "#F77F00", true], ["GuangNa", "675", "Жёлтый", "#FCBF49", true],
    ["GuangNa", "680", "Мятный", "#2A9D8F", true], ["GuangNa", "732", "Сиреневый", "#9B72AA", true],
    ["GuangNa", "772", "Небесно-голубой", "#75BDE0", true], ["GuangNa", "821", "Какао", "#8D5A46", true],
    ["HuggyFun", "620", "Глубокий синий", "#264653", true], ["HuggyFun", "605", "Лимонный", "#F5E642", true],
    ["HuggyFun", "618", "Лавандовый", "#B59BC8", true], ["HuggyFun", "642", "Коралловый", "#FF6B5E", true],
    ["Languo", "012", "Слоновая кость", "#F4F1EA", false], ["Languo", "045", "Оливковый", "#818B45", false],
    ["Arrtx", "A104", "Красный мак", "#C83F49", false], ["Arrtx", "A210", "Морская волна", "#4A9A9B", false],
    ["Enmy", "E08", "Персиковый", "#F3A77A", false], ["Enmy", "E33", "Лесной зелёный", "#477954", false],
    ["Touch", "15", "Золотистый жёлтый", "#E5A94C", false], ["Touch", "48", "Винный", "#8E3B52", false],
    ["Ohuhu", "R120", "Розовый кварц", "#D98BA2", false], ["Ohuhu", "B050", "Ледяной синий", "#8BBBD1", false],
    ["GuangNa", "609", "Карамельный", "#C78355", false], ["GuangNa", "690", "Бирюзовый", "#45B3A4", false],
    ["GuangNa", "750", "Сливовый", "#743D68", false],
    ["HuggyFun", "633", "Клубничный", "#E84855", false], ["HuggyFun", "670", "Лаймовый", "#A9C941", false],
    ["Languo", "031", "Песочный", "#D4B483", false], ["Languo", "052", "Хвойный", "#436B4D", false],
    ["Arrtx", "A055", "Кобальтовый", "#3157A4", false], ["Arrtx", "A128", "Коралловый", "#F07868", false],
    ["Enmy", "E14", "Сиреневый туман", "#B6A1C9", false], ["Enmy", "E41", "Морская глубина", "#236B78", false],
    ["Touch", "23", "Терракотовый", "#C56A4A", false], ["Touch", "56", "Зелёный мох", "#6F8051", false],
    ["Ohuhu", "G070", "Листва", "#5E9B64", false], ["Ohuhu", "Y030", "Медовый", "#E8B94F", false],
    ["Posca", "PC-1MR-W", "Белый", "#F5F2E9", true], ["Posca", "PC-1MR-R", "Красный", "#E53935", true],
    ["Posca", "PC-1MR-B", "Синий", "#2864B4", true], ["Posca", "PC-1MR-G", "Зелёный", "#31965B", true],
    ["Posca", "PC-1MR-Y", "Жёлтый", "#F4D443", true],
    ["Mazari", "MZ-01", "Розовый", "#E77CA8", false], ["Mazari", "MZ-02", "Небесный", "#72B9D2", false],
    ["Mazari", "MZ-03", "Лимонный", "#E8DB59", false], ["Mazari", "MZ-04", "Оранжевый", "#E98B42", false],
    ["Mazari", "MZ-05", "Салатовый", "#A6BE52", false],
    ["Vista-Artista", "VA-101", "Титановый белый", "#F0EEE8", false], ["Vista-Artista", "VA-203", "Кадмий красный", "#C83D42", false],
    ["Vista-Artista", "VA-307", "Ультрамарин", "#354F9B", false], ["Vista-Artista", "VA-412", "Травяной", "#538A50", false],
    ["Vista-Artista", "VA-508", "Охра", "#C69B4A", false],
    ["Brutfuner", "B-01", "Снежный", "#F2F1EA", false], ["Brutfuner", "R-18", "Малиновый", "#C83E67", false],
    ["Brutfuner", "Y-07", "Золотистый", "#E7BC3B", false], ["Brutfuner", "G-12", "Изумрудный", "#19866B", false],
    ["Brutfuner", "B-23", "Индиго", "#414B91", false],
    ["Prismacolor", "PC935", "Чёрный", "#202126", false], ["Prismacolor", "PC922", "Алый", "#D83B40", false],
    ["Prismacolor", "PC1008", "Жёлтый", "#F3D44A", false], ["Prismacolor", "PC989", "Корица", "#A66B47", false],
    ["Prismacolor", "PC105", "Академический серый", "#85868B", false], ["Prismacolor", "PC1103", "Морская волна", "#3B9C9A", false]
  ];

  const catalogRows = [
    ["Disney Hachette", "Герои и злодеи Дисней (Héros & Méchants)", 100],
    ["Disney Hachette", "Большая классика Дисней — Том 1", 100],
    ["Disney Hachette", "Большая классика Дисней — Том 2", 100],
    ["Disney Hachette", "Большая классика Дисней — Том 3", 100],
    ["Disney Hachette", "Большая классика Дисней — Том 4", 100],
    ["Disney Hachette", "Большая классика Дисней — Том 5", 100],
    ["Disney Hachette", "Большая классика Дисней — Том 6", 100],
    ["Disney Hachette", "Большая классика Дисней — Том 7", 100],
    ["Disney Hachette", "Большая классика Дисней — Том 8", 100],
    ["Disney Hachette", "Большая классика Дисней — Том 9", 100],
    ["Disney Hachette", "Большая классика Дисней — Том 10", 100],
    ["Disney Hachette", "Большая классика Дисней — Том 11", 100],
    ["Disney Hachette", "Большая классика Дисней — Том 12", 100],
    ["Disney Hachette", "Большая классика Дисней — Том 13", 100],
    ["Disney Hachette", "Принцессы Дисней (Princesses)", 100],
    ["Disney Hachette", "Злодеи Дисней (Méchants)", 100],
    ["Disney Hachette", "Милые малыши Дисней (Babies)", 100],
    ["Disney Hachette", "Животные Дисней (Animaux)", 100],
    ["Disney Hachette", "Любовь и романтика (Love)", 100],
    ["Disney Hachette", "Витражи Дисней (Vitraux)", 100],
    ["Disney Hachette", "Волшебные пейзажи (Paysages)", 100],
    ["Pixar", "Pixar — Лучшие мультфильмы", 100],
    ["Pixar", "История игрушек", 100],
    ["Pixar", "В поисках Немо", 100],
    ["Pixar", "Корпорация монстров", 100],
    ["Pixar", "Вверх", 100],
    ["Disney Hachette", "Король Лев", 100],
    ["Disney Hachette", "Лило и Стич", 100],
    ["Disney Hachette", "Холодное сердце", 100],
    ["Disney Hachette", "Алиса в Стране чудес", 100],
    ["Кино и Сериалы", "Сверхъестественное (Supernatural)", 60],
    ["Кино и Сериалы", "Звёздные войны (Star Wars)", 100],
    ["Кино и Сериалы", "Марвел: Супергерои", 100],
    ["Кино и Сериалы", "Очень странные дела", 80],
    ["Кино и Сериалы", "Уэнсдэй (Wednesday)", 80],
    ["Фэнтези и Аниме", "Гарри Поттер — Волшебный мир", 100],
    ["Фэнтези и Аниме", "Властелин Колец", 100],
    ["Фэнтези и Аниме", "Ведьмак (The Witcher)", 100],
    ["Фэнтези и Аниме", "Аниме: Миры Миядзаки", 100],
    ["Фэнтези и Аниме", "Клинок, рассекающий демонов", 100],
    ["Фэнтези и Аниме", "Наруто", 100],
    ["Фэнтези и Аниме", "Мистические животные", 80],
    ["Фэнтези и Аниме", "Готика и Тёмное фэнтези", 100],
    ["Антистресс и Витражи", "Мандала и Дзен", 80],
    ["Антистресс и Витражи", "Ботанические витражи", 80],
    ["Антистресс и Витражи", "Тайный сад", 80],
    ["Антистресс и Витражи", "Цветочные фантазии", 80],
    ["Антистресс и Витражи", "Города мечты", 80],
    ["Антистресс и Витражи", "Подводный мир", 80],
    ["Антистресс и Витражи", "Драконы и легенды", 80]
  ];
  const BOOK_CATALOG = catalogRows.map(function (row, index) {
    return {
      id: "catalog-" + (index + 1),
      series: row[0],
      title: row[1],
      totalPages: row[2]
    };
  });

  const DEFAULT_DATA = {
    brands: ["GuangNa", "HuggyFun", "Languo", "Arrtx", "Enmy", "Posca", "Mazari", "Vista-Artista", "Touch", "Ohuhu", "Brutfuner", "Prismacolor"],
    artworks: [],
    publishedPagesCount: 0,
    proExpiresAt: null,
    isPro: false,
    markers: markerRows.map(function (row, index) {
      return { id: "marker-" + (index + 1), brand: row[0], code: row[1], name: row[2], hex: row[3], inStock: row[4], isDry: false };
    }),
    books: [{
      id: "book-disney-hm",
      catalogId: "catalog-1",
      series: "Disney Hachette",
      title: "Герои и злодеи Дисней (Héros & Méchants)",
      totalPages: 100,
      coverGradient: "linear-gradient(135deg, #D9776C 0%, #8E54E9 100%)",
      pages: (function () {
        const pages = {};
        for (let page = 1; page <= 35; page += 1) pages[String(page)] = { status: "done" };
        pages["1"].colorCodes = colorCodes.map(function (item) { return Object.assign({}, item); });
        pages["39-40"] = { status: "in_progress", colorCodes: colorCodes.map(function (item) { return Object.assign({}, item); }) };
        return pages;
      })()
    }]
  };

  let state;

  function cloneDefault() {
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  function isValidState(value) {
    return value && Array.isArray(value.brands) && Array.isArray(value.markers) && Array.isArray(value.books);
  }

  function migrateState(data) {
    let migrated = false;
    if (!Array.isArray(data.artworks)) { data.artworks = []; migrated = true; }
    if (!Number.isInteger(data.publishedPagesCount) || data.publishedPagesCount < 0) { data.publishedPagesCount = 0; migrated = true; }
    if (typeof data.isPro !== "boolean") { data.isPro = false; migrated = true; }
    if (!Object.prototype.hasOwnProperty.call(data, "proExpiresAt")) { data.proExpiresAt = null; migrated = true; }
    DEFAULT_DATA.brands.forEach(function (brand) {
      if (data.brands.indexOf(brand) === -1) {
        data.brands.push(brand);
        migrated = true;
      }
    });
    DEFAULT_DATA.markers.forEach(function (marker) {
      if (!data.markers.some(function (item) { return item && item.id === marker.id; })) {
        data.markers.push(Object.assign({}, marker));
        migrated = true;
      }
    });
    data.books.forEach(function (book) {
      if (!book || typeof book !== "object") return;
      if (book.id === "book-disney-hm" && !book.catalogId) {
        book.catalogId = "catalog-1";
        book.series = "Disney Hachette";
        migrated = true;
      }
    });
    return migrated;
  }

  function isValidBackup(value) {
    if (!isValidState(value) ||
        !value.brands.every(function (brand) { return typeof brand === "string"; }) ||
        !value.markers.every(function (marker) {
          return marker && typeof marker.id === "string" && typeof marker.brand === "string" &&
            typeof marker.code === "string" && typeof marker.name === "string" &&
            typeof marker.hex === "string" && /^#[0-9a-f]{6}$/i.test(marker.hex) &&
            typeof marker.inStock === "boolean" && typeof marker.isDry === "boolean";
        }) ||
        !value.books.every(function (book) {
          if (!book || typeof book.id !== "string" || typeof book.title !== "string" ||
              !Number.isInteger(book.totalPages) || book.totalPages < 1 ||
              !book.pages || typeof book.pages !== "object" || Array.isArray(book.pages)) return false;
          return Object.keys(book.pages).every(function (pageKey) {
            const page = book.pages[pageKey];
            if (!page || typeof page !== "object" || Array.isArray(page) ||
                (page.status !== undefined && ["none", "in_progress", "done"].indexOf(page.status) === -1) ||
                (page.isPublished !== undefined && typeof page.isPublished !== "boolean") ||
                (page.stripPhotoDataUrl !== undefined &&
                  (typeof page.stripPhotoDataUrl !== "string" || !/^data:image\/jpeg;base64,/i.test(page.stripPhotoDataUrl)))) return false;
            return page.colorCodes === undefined || (Array.isArray(page.colorCodes) && page.colorCodes.every(function (code) {
              return code && typeof code.symbol === "string" && code.symbol.trim().length > 0 &&
                code.symbol.length <= 12 && typeof code.hex === "string" && /^#[0-9a-f]{6}$/i.test(code.hex) &&
                (code.painted === undefined || typeof code.painted === "boolean");
            }));
          });
        }) ||
        (Object.prototype.hasOwnProperty.call(value, "artworks") && !Array.isArray(value.artworks)) ||
        (Object.prototype.hasOwnProperty.call(value, "publishedPagesCount") &&
          (!Number.isInteger(value.publishedPagesCount) || value.publishedPagesCount < 0)) ||
        (Object.prototype.hasOwnProperty.call(value, "isPro") && typeof value.isPro !== "boolean") ||
        (Object.prototype.hasOwnProperty.call(value, "proExpiresAt") &&
          value.proExpiresAt !== null && typeof value.proExpiresAt !== "string")) return false;
    return !Array.isArray(value.artworks) || value.artworks.every(function (artwork) {
      return artwork && typeof artwork.id === "string" && typeof artwork.bookId === "string" &&
        typeof artwork.bookTitle === "string" && Number.isInteger(artwork.pageNumber) &&
        typeof artwork.photoDataUrl === "string" && /^data:image\/jpeg;base64,/i.test(artwork.photoDataUrl) &&
        typeof artwork.durationText === "string" && typeof artwork.notes === "string" &&
        typeof artwork.completedAt === "string";
    });
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error("Не удалось сохранить данные Колориум в локальном хранилище.", error);
      throw error;
    }
    return state;
  }

  function init() {
    let saved;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      console.error("Не удалось прочитать данные Колориум из локального хранилища.", error);
      state = cloneDefault();
      return state;
    }
    if (saved) {
      let parsed;
      try {
        parsed = JSON.parse(saved);
      } catch (error) {
        console.error("Не удалось прочитать данные Колориум из локального хранилища.", error);
      }
      if (isValidState(parsed)) {
        state = parsed;
        if (migrateState(state)) saveState();
        return state;
      }
    }
    state = cloneDefault();
    saveState();
    return state;
  }

  function getState() {
    if (!state) init();
    return state;
  }

  function reset() {
    state = cloneDefault();
    saveState();
    return state;
  }

  function restoreBackup(value) {
    if (!isValidBackup(value)) {
      throw new TypeError("Файл не похож на резервную копию Колориум или содержит некорректные данные.");
    }
    const previousState = state;
    state = JSON.parse(JSON.stringify(value));
    migrateState(state);
    try {
      saveState();
    } catch (error) {
      state = previousState;
      throw error;
    }
    return state;
  }

  function addBook(title, totalPages) {
    if (!hasProAccess() && getState().books.length >= 2) {
      throw new RangeError("В бесплатной версии доступно не более двух книг.");
    }
    const cleanTitle = String(title || "").trim();
    const pages = Number(totalPages);
    if (!cleanTitle || !Number.isInteger(pages) || pages < 1 || pages > 300) {
      throw new TypeError("Укажите название и количество страниц от 1 до 300.");
    }
    const book = {
      id: "book-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
      title: cleanTitle,
      totalPages: pages,
      coverGradient: "linear-gradient(135deg, #68A377 0%, #2A9D8F 100%)",
      pages: {}
    };
    getState().books.unshift(book);
    try {
      saveState();
    } catch (error) {
      getState().books.shift();
      throw error;
    }
    return book;
  }

  function addCatalogBook(catalogId) {
    const bookInfo = BOOK_CATALOG.find(function (item) { return item.id === catalogId; });
    if (!bookInfo) throw new RangeError("Книга каталога не найдена: " + catalogId);
    if (getState().books.some(function (item) { return item.catalogId === catalogId; })) {
      throw new RangeError("Эта книга уже добавлена в библиотеку.");
    }
    const book = {
      id: "book-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
      catalogId: bookInfo.id,
      series: bookInfo.series,
      title: bookInfo.title,
      totalPages: bookInfo.totalPages,
      coverGradient: "linear-gradient(135deg, #68A377 0%, #2A9D8F 100%)",
      pages: {}
    };
    if (!hasProAccess() && getState().books.length >= 2) {
      throw new RangeError("В бесплатной версии доступно не более двух книг.");
    }
    getState().books.unshift(book);
    try {
      saveState();
    } catch (error) {
      getState().books.shift();
      throw error;
    }
    return book;
  }

  function hasProAccess() {
    const data = getState();
    if (!data.isPro) return false;
    const expiresAt = data.proExpiresAt ? new Date(data.proExpiresAt).getTime() : null;
    if (expiresAt !== null && (!Number.isFinite(expiresAt) || expiresAt <= Date.now())) {
      data.isPro = false;
      data.proExpiresAt = null;
      saveState();
      return false;
    }
    return true;
  }

  function activatePro(days) {
    const duration = days === undefined || days === null ? null : Number(days);
    if (duration !== null && (!Number.isFinite(duration) || duration <= 0)) {
      throw new TypeError("Срок Про-доступа должен быть положительным числом дней.");
    }
    const data = getState();
    const previousIsPro = data.isPro;
    const previousExpiry = data.proExpiresAt;
    data.isPro = true;
    data.proExpiresAt = duration === null ? null : new Date(Date.now() + duration * 86400000).toISOString();
    try {
      saveState();
    } catch (error) {
      data.isPro = previousIsPro;
      data.proExpiresAt = previousExpiry;
      throw error;
    }
    return data;
  }

  function publishPage(bookId, pageNumber) {
    const book = getState().books.find(function (item) { return item.id === bookId; });
    if (!book) throw new RangeError("Книга не найдена: " + bookId);
    const pageKey = String(pageNumber);
    const page = book.pages && book.pages[pageKey];
    if (!page) throw new RangeError("Страница не найдена: " + pageKey);
    if (page.isPublished) throw new RangeError("Эта страница уже опубликована.");
    if (!page.stripPhotoDataUrl) throw new TypeError("Для защиты от накруток прикрепите фото таблицы кодов.");
    if (!Array.isArray(page.colorCodes) || page.colorCodes.length < 10) {
      throw new TypeError("Добавьте минимум 10 символов с цветами.");
    }
    const uniqueColors = [];
    page.colorCodes.forEach(function (item) {
      const hex = String(item.hex || "").replace(/^#/, "");
      if (!/^[0-9a-f]{6}$/i.test(hex)) return;
      const rgb = [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16)
      ];
      const isUnique = uniqueColors.every(function (color) {
        const red = rgb[0] - color[0];
        const green = rgb[1] - color[1];
        const blue = rgb[2] - color[2];
        return Math.sqrt(red * red + green * green + blue * blue) > 25;
      });
      if (isUnique) uniqueColors.push(rgb);
    });
    if (uniqueColors.length < 8) {
      throw new TypeError("Используйте минимум 8 разных цветов (расстояние между цветами должно быть больше 25).");
    }
    const alreadyPro = hasProAccess();
    const previousCount = getState().publishedPagesCount;
    const previousIsPro = getState().isPro;
    const previousExpiry = getState().proExpiresAt;
    page.isPublished = true;
    getState().publishedPagesCount = previousCount + 1;
    const proGranted = getState().publishedPagesCount >= 5 && !alreadyPro;
    if (proGranted) {
      getState().isPro = true;
      getState().proExpiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
    }
    try {
      saveState();
    } catch (error) {
      page.isPublished = false;
      getState().publishedPagesCount = previousCount;
      getState().isPro = previousIsPro;
      getState().proExpiresAt = previousExpiry;
      throw error;
    }
    return {
      publishedPagesCount: getState().publishedPagesCount,
      isPro: getState().isPro,
      proExpiresAt: getState().proExpiresAt,
      proGranted: proGranted
    };
  }

  function savePageScanPhoto(bookId, pageNumber, photoDataUrl) {
    if (typeof photoDataUrl !== "string" || !/^data:image\/jpeg;base64,/i.test(photoDataUrl)) {
      throw new TypeError("Фото таблицы кодов должно быть в формате JPEG.");
    }
    const page = getPage(bookId, pageNumber);
    const previousPhoto = page.stripPhotoDataUrl;
    page.stripPhotoDataUrl = photoDataUrl;
    try {
      saveState();
    } catch (error) {
      if (previousPhoto === undefined) delete page.stripPhotoDataUrl;
      else page.stripPhotoDataUrl = previousPhoto;
      throw error;
    }
    return page;
  }

  function addPageSymbols(bookId, pageNumber, colorCodesArray) {
    if (!Array.isArray(colorCodesArray) || !colorCodesArray.length) {
      throw new TypeError("Добавьте хотя бы один цвет.");
    }
    const codes = colorCodesArray.map(function (item) {
      const symbol = String(item && item.symbol || "").trim();
      const hex = String(item && item.hex || "").trim();
      if (!symbol || symbol.length > 12 || !/^#[0-9a-f]{6}$/i.test(hex)) {
        throw new TypeError("Некорректный символ или HEX-цвет.");
      }
      return { symbol: symbol, hex: hex.toUpperCase(), painted: false };
    });
    const page = getPage(bookId, pageNumber);
    const previousCodes = page.colorCodes.slice();
    page.colorCodes = page.colorCodes.concat(codes);
    try {
      saveState();
    } catch (error) {
      page.colorCodes = previousCodes;
      throw error;
    }
    return page;
  }

  function addArtwork(artworkData) {
    const data = artworkData || {};
    const book = getState().books.find(function (item) { return item.id === data.bookId; });
    const pageNumber = Number(data.pageNumber);
    if (!book) throw new RangeError("Книга не найдена: " + data.bookId);
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > book.totalPages) {
      throw new TypeError("Укажите номер страницы в пределах книги.");
    }
    if (typeof data.photoDataUrl !== "string" || !/^data:image\/jpeg;base64,/i.test(data.photoDataUrl)) {
      throw new TypeError("Добавьте фотографию в формате JPEG.");
    }
    const artwork = {
      id: "artwork-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
      bookId: book.id,
      bookTitle: book.title,
      pageNumber: pageNumber,
      durationText: String(data.duration || "").trim(),
      notes: String(data.note || "").trim(),
      photoDataUrl: data.photoDataUrl,
      completedAt: new Date().toISOString()
    };
    const page = getPage(book.id, pageNumber);
    const previousStatus = page.status;
    page.status = "done";
    getState().artworks.unshift(artwork);
    try {
      saveState();
    } catch (error) {
      getState().artworks.shift();
      page.status = previousStatus;
      throw error;
    }
    return artwork;
  }

  function deleteArtwork(artworkId) {
    const artworks = getState().artworks;
    const index = artworks.findIndex(function (item) { return item.id === artworkId; });
    if (index === -1) throw new RangeError("Работа не найдена: " + artworkId);
    const removed = artworks.splice(index, 1)[0];
    try {
      saveState();
    } catch (error) {
      artworks.splice(index, 0, removed);
      throw error;
    }
    return removed;
  }

  function importPageCodes(bookId, pageNumber, colorCodesArray) {
    if (!Array.isArray(colorCodesArray)) throw new TypeError("Код страницы содержит некорректные символы.");
    const pageKey = String(pageNumber || "").trim();
    if (!/^\d+(?:-\d+)?$/.test(pageKey)) throw new TypeError("Укажите корректный номер страницы.");
    const importedCodes = colorCodesArray.map(function (item) {
      const symbol = String(item && item.symbol || "").trim();
      const hex = String(item && item.hex || "").trim();
      if (!symbol || symbol.length > 12 || !/^#[0-9a-f]{6}$/i.test(hex)) {
        throw new TypeError("Код страницы содержит некорректный символ или цвет.");
      }
      return { symbol: symbol, hex: hex.toUpperCase(), painted: false };
    });
    const page = getPage(bookId, pageKey);
    const previousCodes = page.colorCodes;
    page.colorCodes = importedCodes;
    try {
      saveState();
    } catch (error) {
      page.colorCodes = previousCodes;
      throw error;
    }
    return page;
  }

  function findMarker(markerId) {
    const marker = getState().markers.find(function (item) { return item.id === markerId; });
    if (!marker) throw new RangeError("Маркер не найден: " + markerId);
    return marker;
  }

  function toggleMarkerStock(markerId) {
    const marker = findMarker(markerId);
    marker.inStock = !marker.inStock;
    saveState();
    return marker;
  }

  function toggleMarkerDry(markerId) {
    const marker = findMarker(markerId);
    marker.isDry = !marker.isDry;
    if (marker.isDry) marker.inStock = false;
    saveState();
    return marker;
  }

  function setMarkersInStockByBrand(brand) {
    const cleanBrand = String(brand || "All");
    if (cleanBrand !== "All" && getState().brands.indexOf(cleanBrand) === -1) {
      throw new RangeError("Бренд не найден: " + cleanBrand);
    }
    const changed = [];
    getState().markers.forEach(function (marker) {
      if ((cleanBrand === "All" || marker.brand === cleanBrand) && !marker.isDry && !marker.inStock) {
        changed.push(marker);
        marker.inStock = true;
      }
    });
    try {
      saveState();
    } catch (error) {
      changed.forEach(function (marker) { marker.inStock = false; });
      throw error;
    }
    return changed.length;
  }

  function addCustomMarker(markerData) {
    const data = markerData || {};
    const brand = String(data.brand || "").trim();
    const code = String(data.code || "").trim();
    const name = String(data.name || "").trim();
    const hex = String(data.hex || "").trim().toUpperCase();
    if (getState().brands.indexOf(brand) === -1) throw new TypeError("Выберите бренд маркера из списка.");
    if (!code || code.length > 40 || !name || name.length > 80 || !/^#[0-9A-F]{6}$/.test(hex)) {
      throw new TypeError("Укажите код, название и корректный HEX-цвет маркера.");
    }
    const marker = {
      id: "marker-custom-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
      brand: brand,
      code: code,
      name: name,
      hex: hex,
      inStock: true,
      isDry: false
    };
    getState().markers.unshift(marker);
    try {
      saveState();
    } catch (error) {
      getState().markers.shift();
      throw error;
    }
    return marker;
  }

  function getPage(bookId, pageNumber) {
    const book = getState().books.find(function (item) { return item.id === bookId; });
    if (!book) throw new RangeError("Книга не найдена: " + bookId);
    if (!book.pages || typeof book.pages !== "object") book.pages = {};
    const key = String(pageNumber);
    if (!book.pages[key]) book.pages[key] = { status: "none" };
    if (!Array.isArray(book.pages[key].colorCodes)) book.pages[key].colorCodes = [];
    return book.pages[key];
  }

  function setPageStatus(bookId, pageNumber, status) {
    if (["none", "in_progress", "done"].indexOf(status) === -1) {
      throw new TypeError("Недопустимый статус страницы: " + status);
    }
    const page = getPage(bookId, pageNumber);
    page.status = status;
    saveState();
    return page;
  }

  function addPageSymbol(bookId, pageNumber, symbol, hex) {
    const cleanSymbol = String(symbol || "").trim();
    const cleanHex = String(hex || "").trim();
    if (!cleanSymbol || cleanSymbol.length > 12 || !/^#[0-9a-f]{6}$/i.test(cleanHex)) {
      throw new TypeError("Укажите символ и корректный HEX-цвет.");
    }
    const page = getPage(bookId, pageNumber);
    const item = { symbol: cleanSymbol, hex: cleanHex.toUpperCase(), painted: false };
    page.colorCodes.push(item);
    saveState();
    return item;
  }

  function setPageSymbolOverride(bookId, pageNumber, symbolIndex, markerId) {
    const index = Number(symbolIndex);
    const page = getPage(bookId, pageNumber);
    if (!Number.isInteger(index) || index < 0 || index >= page.colorCodes.length) {
      throw new RangeError("Символ страницы не найден: " + symbolIndex);
    }
    if (markerId !== null && markerId !== undefined) findMarker(markerId);
    if (markerId) page.colorCodes[index].overrideMarkerId = markerId;
    else delete page.colorCodes[index].overrideMarkerId;
    saveState();
    return page.colorCodes[index];
  }

  function togglePageSymbolPainted(bookId, pageNumber, symbolIndex) {
    const index = Number(symbolIndex);
    const page = getPage(bookId, pageNumber);
    if (!Number.isInteger(index) || index < 0 || index >= page.colorCodes.length) {
      throw new RangeError("Символ страницы не найден: " + symbolIndex);
    }
    const item = page.colorCodes[index];
    item.painted = !item.painted;
    saveState();
    return item;
  }

  function seedPageDefaultCodes(bookId, pageNumber) {
    const page = getPage(bookId, pageNumber);
    if (page.colorCodes.length) return page;
    page.colorCodes = colorCodes.map(function (item) {
      return Object.assign({}, item, { painted: false });
    });
    saveState();
    return page;
  }

  window.KoloriumDB = {
    BOOK_CATALOG: BOOK_CATALOG,
    init: init,
    getState: getState,
    saveState: saveState,
    reset: reset,
    restoreBackup: restoreBackup,
    addBook: addBook,
    addCatalogBook: addCatalogBook,
    hasProAccess: hasProAccess,
    activatePro: activatePro,
    publishPage: publishPage,
    savePageScanPhoto: savePageScanPhoto,
    addPageSymbols: addPageSymbols,
    addArtwork: addArtwork,
    deleteArtwork: deleteArtwork,
    importPageCodes: importPageCodes,
    toggleMarkerStock: toggleMarkerStock,
    toggleMarkerDry: toggleMarkerDry,
    setMarkersInStockByBrand: setMarkersInStockByBrand,
    addCustomMarker: addCustomMarker,
    setPageStatus: setPageStatus,
    addPageSymbol: addPageSymbol,
    setPageSymbolOverride: setPageSymbolOverride,
    togglePageSymbolPainted: togglePageSymbolPainted,
    seedPageDefaultCodes: seedPageDefaultCodes
  };
})();
