(function () {
  "use strict";

  const core = window.uiCore;
  const db = window.KoloriumDB;
  const i18n = window.KoloriumI18n;
  const state = core.state;
  const PAGE_SIZE = core.PAGE_SIZE_BOOKS;
  let pagePaletteShowAllMarkers = null;

  const booksListEl = core.getEl("books-list");
  const booksShelfEl = core.getEl("books-shelf-container");
  const booksCountEl = core.getEl("books-count");
  const addBookSheet = core.getEl("bottom-sheet-add-book");
  const addBookGrid = core.getEl("add-book-cover-grid");
  const addBookSearch = core.getEl("add-book-search");
  const addBookCategoryPills = core.getEl("add-book-category-pills");
  const addBookArtistPills = core.getEl("add-book-artist-pills");
  const addBookFeedback = core.getEl("add-book-feedback");
  const addBookCustomBtn = core.getEl("btn-add-book-custom");
  const openAddBookBtn = core.getEl("btn-add-book");
  const formAddBook = core.getEl("form-add-book");
  const customBookFeedback = core.getEl("custom-book-feedback");
  const modalAddBook = core.getEl("modal-add-book");
  const bookCoverButton = core.getEl("btn-upload-book-cover");
  const bookCoverFile = core.getEl("book-cover-file");
  const bookCoverFeedback = core.getEl("book-cover-feedback");
  const bookDetailFeedback = core.getEl("book-detail-feedback");
  const bookDetailView = core.getEl("book-detail-view");
  const pageDetailView = core.getEl("page-detail-view");
  const backButton = core.getEl("btn-back");
  const segmentedNav = core.getEl("segmented-pill");
  const bottomNav = core.getEl("bottom-nav");
  const brandLockup = document.querySelector("#app-header .brand-lockup");

  const BOOK_CATEGORIES = [
    "Все",
    "По номерам",
    "Disney и Pixar",
    "Аниме и манга",
    "Фэнтези и мистика",
    "Уютные миры",
    "Животные и котики",
    "Цветы и природа",
    "Мандалы и узоры",
    "Люди и портреты",
    "Тату и черепа",
    "Кино и комиксы"
  ];
  const BOOK_ARTISTS = [
    "Hachette Heroes",
    "Johanna Basford",
    "Kerby Rosanes",
    "Coco Wyo",
    "Hannah Karlzon",
    "Maria Trolle",
    "Jade Summer",
    "Creative Haven",
    "Millie Marotta",
    "Southern Lotus",
    "Bobbie Goods"
  ];

  let currentCategory = "Все";
  let currentArtist = "Все авторы";
  let currentSearch = "";
  let visibleCatalogCount = PAGE_SIZE;
  let pageTimerSeconds = 0;
  let pageTimerRunning = false;
  let pageTimerInterval = null;
  let currentPageNumber = null;

  function normalizeBookText(value) {
    return String(value || "").toLowerCase()
      .replace(/герои и злодеи/g, "heros & mechants")
      .replace(/коко вио/g, "coco wyo")
      .replace(/гарри поттер/g, "harry potter")
      .replace(/дисней/g, "disney")
      .replace(/ашетт/g, "hachette")
      .replace(/батл/g, "battle")
      .replace(/геркулес/g, "hercules")
      .replace(/стич/g, "stitch")
      .replace(/мандала/g, "mandala")
      .replace(/аниме/g, "anime")
      .replace(/том /g, "tome ")
      .normalize("NFD").replace(/([a-z])[\u0300-\u036f]+/g, "$1");
  }

  function bookCategory(book) {
    if (BOOK_CATEGORIES.indexOf(book.category) !== -1 && book.category !== "Все") return book.category;
    const title = normalizeBookText([book.titleRu, book.titleIntl, book.author, book.artist].join(" "));
    const series = normalizeBookText(book.series);
    const text = series + " " + title;
    if (/color by number|paint by number|by numbers|по номерам/.test(text)) return "По номерам";
    if (/disney|pixar|дизне|дисне|пиксар/.test(text)) return "Disney и Pixar";
    if (/anime|manga|аниме|манга|demon slayer|one piece|dragon ball|naruto|pokemon/.test(text)) return "Аниме и манга";
    if (/tattoo|skull|череп|тату/.test(text)) return "Тату и черепа";
    if (/animal|animals|cat|cats|kitty|dog|dogs|wildlife|кот|живот|собак|птиц|рыб|лошад/.test(text) ||
        /живот/.test(series)) return "Животные и котики";
    if (/flower|floral|garden|botanical|nature|plant|forest|cactus|beach|butterfl|ocean|waterfall|природ|цвет|сад|растени|лес/.test(text) ||
        /природ/.test(series)) return "Цветы и природа";
    if (/mandala|pattern|geometric|ornament|мандал|узор/.test(text) ||
        /мандал/.test(series)) return "Мандалы и узоры";
    if (/portrait|people|person|fashion|face|human|anatomy|physiology|sports|football|athlete|alphabet|letters|preschool|портрет|люд|мод/.test(text)) return "Люди и портреты";
    if (/fantasy|mystic|magic|witch|dragon|unicorn|fairy|myth|shadow|horror|wizard|harry potter|american gods|bible|фэнтез|мистик|маг|ведьм|дракон|единорог|сказ|волшеб|теней/.test(text)) return "Фэнтези и мистика";
    if (/cozy|cosy|cute|kawaii|cottage|hygge|home|christmas|holiday|valentine|for adults|adult coloring|уют|мил|кавай|домаш/.test(text)) return "Уютные миры";
    if (/superhero|super hero|comic|cartoon|marvel|dc comics|film|movie|heroes|heartstopper|lorax|cars|супергер|комикс|мультфильм|кино/.test(text) ||
        /супергер/.test(series)) return "Кино и комиксы";
    return null;
  }

  function bookMatchesArtist(book, artist) {
    const searchable = normalizeBookText([
      book.titleRu, book.titleIntl, book.author, book.artist, book.publisher, book.series, book.seriesIntl
    ].join(" "));
    return searchable.indexOf(normalizeBookText(artist)) !== -1;
  }

  function pageStatus(book, pageNumber) {
    const page = book.pages && book.pages[String(pageNumber)];
    if (typeof page === "string") return page;
    return page && typeof page.status === "string" ? page.status : "none";
  }

  function updateBooksCount(count) {
    if (booksCountEl) booksCountEl.textContent = "Книги (" + count + ")";
  }

  function renderIllustratedBookCover(book) {
    const title = core.escapeHtml((book.title || book.titleRu || "").toString().slice(0, 48));
    const pages = book.totalPages || 0;
    const series = (book.series || "").toString();
    let h = 0;
    for (let i = 0; i < (title + series).length; i++) h = (h * 31 + (title + series).charCodeAt(i)) >>> 0;
    const hue1 = h % 360;
    const hue2 = (h + 47) % 360;
    const grad = "linear-gradient(135deg, hsl(" + hue1 + ", 62%, 46%) 0%, hsl(" + hue2 + ", 58%, 32%) 100%)";
    const coverUrl = String(book.customCoverDataUrl || book.coverUrl || book.image || book.cover || "").trim();
    const volumeMatch = [book.title, book.titleRu, book.titleIntl, book.series, book.seriesIntl]
      .join(" ").match(/\b(?:tome|vol(?:ume)?|part)\s*\.?\s*#?\s*(\d+)\b|\bтом\s*\.?\s*#?\s*(\d+)\b/i);
    const volume = volumeMatch ? volumeMatch[1] || volumeMatch[2] : "";
    const image = coverUrl ? '<img src="' + core.escapeHtml(coverUrl) +
      '" class="book-cover-img" alt="" decoding="async">' : "";
    return '<div class="book-cover-box book-cover-illustrated' + (coverUrl ? ' has-image' : '') +
      '" style="background:' + grad + ';">' + image +
      '<div class="book-cover-frame"></div>' +
      '<div class="book-cover-title">' + title + '</div>' +
      (volume ? '<div class="book-cover-volume-badge">ТОМ ' + volume + '</div>' : '') +
      '<div class="book-cover-pages-badge">' + pages + ' стр.</div></div>';
  }

  function attachBookCoverFallback(container) {
    container.querySelectorAll(".book-cover-box.has-image .book-cover-img").forEach(function (image) {
      image.addEventListener("error", function () {
        image.remove();
        const cover = container.querySelector(".book-cover-box");
        if (cover) cover.classList.remove("has-image");
      }, { once: true });
    });
  }

  function renderBooks() {
    const data = db.getState();
    const books = data.books.slice();
    updateBooksCount(books.length);
    booksListEl.innerHTML = "";

    if (books.length === 0) {
      booksListEl.innerHTML = `
        <div class="empty-card">
          <div class="empty-illustration" aria-hidden="true">📚</div>
          <h2>Библиотека пуста</h2>
          <p>Добавь свою первую раскраску из каталога или создай свою.</p>
        </div>
      `;
      return;
    }

    books.forEach(function (book) {
      const done = Array.from({ length: book.totalPages }, function (_, index) {
        return pageStatus(book, index + 1) === "done";
      }).filter(Boolean).length;
      const pct = book.totalPages ? Math.round((done / book.totalPages) * 100) : 0;
      const coverHtml = renderIllustratedBookCover(book);
      const coverPages = book.customCoverDataUrl || book.coverUrl
        ? '<div class="book-cover-pages">' + book.totalPages + ' стр.</div>'
        : "";
      const el = document.createElement("div");
      el.className = "book-card";
      el.innerHTML = `
        <div class="book-card-main">
          <div class="book-cover detail-book-cover" style="width:72px;" role="img" aria-label="Обложка: ${core.escapeHtml(book.title)}">
            ${coverHtml}
            ${coverPages}
          </div>
          <div class="book-info">
            <div class="book-title">${core.escapeHtml(book.title)}</div>
            <div class="book-progress-row"><span>${done} / ${book.totalPages}</span><span>${pct}%</span></div>
            <div class="progress-track"><span style="width:${pct}%"></span></div>
          </div>
          <button class="book-open" type="button" aria-label="Открыть ${core.escapeHtml(book.title)}" data-book-id="${book.id}">▶</button>
        </div>
      `;
      attachBookCoverFallback(el);
      el.addEventListener("click", function () {
        openBookDetail(book.id);
      });
      el.querySelector(".book-open").addEventListener("click", function (e) {
        e.stopPropagation();
        openBookDetail(book.id);
      });
      booksListEl.appendChild(el);
    });
  }

  function openBookDetail(bookId) {
    const data = db.getState();
    const book = data.books.find(function (b) { return b.id === bookId; });
    if (!book) return;
    state.currentBookId = bookId;
    state.currentPageNumber = null;
    core.getEl("view-my-books").hidden = false;
    booksShelfEl.hidden = true;
    bookDetailView.hidden = false;
    pageDetailView.hidden = true;
    backButton.hidden = false;
    segmentedNav.hidden = true;
    bottomNav.hidden = true;
    if (brandLockup) brandLockup.hidden = true;
    document.body.classList.add("book-detail-open");
    core.getEl("detail-book-title").textContent = book.title;
    if (bookCoverFeedback) bookCoverFeedback.textContent = "";
    if (bookDetailFeedback) bookDetailFeedback.textContent = "";
    core.getEl("detail-book-cover").innerHTML = renderIllustratedBookCover(book);
    attachBookCoverFallback(core.getEl("detail-book-cover"));
    renderPages(book);
  }

  function closeBookDetail() {
    if (!state.currentBookId) return false;
    state.currentBookId = null;
    state.currentPageNumber = null;
    booksShelfEl.hidden = false;
    bookDetailView.hidden = true;
    pageDetailView.hidden = true;
    backButton.hidden = true;
    segmentedNav.hidden = false;
    bottomNav.hidden = false;
    if (brandLockup) brandLockup.hidden = false;
    document.body.classList.remove("book-detail-open");
    return true;
  }

  function togglePageStatus(bookId, pageNumber) {
    const book = db.getState().books.find(function (item) { return item.id === bookId; });
    if (!book) return;
    const currentStatus = pageStatus(book, pageNumber);
    const nextStatus = currentStatus === "none"
      ? "in_progress" : currentStatus === "in_progress" ? "done" : "none";
    try {
      db.setPageStatus(bookId, pageNumber, nextStatus);
      const updatedBook = db.getState().books.find(function (item) { return item.id === bookId; });
      if (updatedBook) renderPages(updatedBook);
      renderBooks();
      core.renderProfile();
      if (bookDetailFeedback) bookDetailFeedback.textContent = "";
    } catch (error) {
      console.error("Could not update book page status.", error);
      if (bookDetailFeedback) bookDetailFeedback.textContent = error.message;
    }
  }

  function renderPages(book) {
    const pagesGrid = core.getEl("pages-grid");
    pagesGrid.innerHTML = "";
    for (let i = 1; i <= book.totalPages; i++) {
      const status = pageStatus(book, i);
      const statusLabel = status === "done" ? "готово" : status === "in_progress" ? "В работе" : "не начата";
      const cell = document.createElement("button");
      cell.className = "page-cell " + status;
      cell.type = "button";
      cell.dataset.pageNumber = String(i);
      cell.setAttribute("aria-label", "Страница " + i + ", " + statusLabel);
      cell.setAttribute("aria-pressed", status === "none" ? "false" : "true");
      cell.innerHTML = '<span class="page-number">' + i + '</span>' +
        (status === "done" ? '<span class="page-status" aria-hidden="true">✓</span>' :
          status === "in_progress" ? '<span class="page-status">🖌 В работе</span>' : "");
      cell.addEventListener("click", function () {
        togglePageStatus(book.id, i);
        openPageDetail(book, i);
      });
      pagesGrid.appendChild(cell);
    }
    const done = Array.from({ length: book.totalPages }, function (_, index) {
      return pageStatus(book, index + 1) === "done";
    }).filter(Boolean).length;
    const inProgress = Array.from({ length: book.totalPages }, function (_, index) {
      return pageStatus(book, index + 1) === "in_progress";
    }).filter(Boolean).length;
    const pct = book.totalPages ? Math.round((done / book.totalPages) * 100) : 0;
    core.getEl("detail-progress-bar").style.width = pct + "%";
    core.getEl("detail-progress-label").textContent = done + " / " + book.totalPages + " (" + pct + "%)";
    core.getEl("detail-in-progress-count").textContent = "В работе: " + inProgress;
    if (bookDetailFeedback) bookDetailFeedback.textContent = "";
  }

  function accuracyBadge(delta) {
    if (delta < 3) return { label: "Точное совпадение", className: "accuracy-exact" };
    if (delta <= 8) return { label: "Близкий тон", className: "accuracy-close" };
    return { label: "Примерный", className: "accuracy-approx" };
  }

  function getOwnedMarkerBrands(data) {
    return new Set((data.ownedKits || []).concat((data.kits || []).map(function (kit) {
      return kit.brand;
    })).filter(Boolean));
  }

  function findTopMarkers(hex, limit, markerScope) {
    const data = db.getState();
    let markers = (data.markers || []).slice();
    if (Array.isArray(markerScope)) {
      markers = markerScope.slice();
    } else {
      const ownedBrands = getOwnedMarkerBrands(data);
      const owned = ownedBrands.size ? markers.filter(function (marker) { return ownedBrands.has(marker.brand); }) : [];
      if (owned.length) markers = owned.concat(markers.filter(function (marker) { return !ownedBrands.has(marker.brand); }));
    }
    return markers.map(function (marker) {
      return { marker: marker, delta: core.deltaE(hex, marker.hex) };
    }).sort(function (a, b) { return a.delta - b.delta; }).slice(0, limit || 5);
  }

  function formatMarkerCount(count) {
    return Number(count || 0).toLocaleString("ru-RU").replace(/[\u00a0\u202f]/g, " ");
  }

  function formatTimer(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return [hours, minutes, secs].map(function (value) { return String(value).padStart(2, "0"); }).join(":");
  }

  function renderPageTimer() {
    const display = core.getEl("page-timer-display");
    const button = core.getEl("btn-page-timer");
    display.textContent = formatTimer(pageTimerSeconds);
    button.textContent = pageTimerRunning ? "Пауза" : "Старт";
    button.setAttribute("aria-pressed", pageTimerRunning ? "true" : "false");
  }

  function openPageDetail(book, pageNumber) {
    pagePaletteShowAllMarkers = null;
    currentPageNumber = String(pageNumber);
    state.currentPageNumber = currentPageNumber;
    pageTimerRunning = false;
    pageTimerSeconds = 0;
    if (pageTimerInterval) clearInterval(pageTimerInterval);
    pageTimerInterval = null;
    renderPageTimer();
    bookDetailView.hidden = true;
    pageDetailView.hidden = false;
    core.getEl("page-detail-title").textContent = (book.title || book.titleRu || "Книга") + " · Страница " + pageNumber;
    if (!state.currentBookId) state.currentBookId = book.id;

    let page = db.getPage ? db.getPage(book.id, pageNumber) : null;
    const palette = window.OPEN_PAGE_PALETTES && (window.OPEN_PAGE_PALETTES[book.catalogId] || window.OPEN_PAGE_PALETTES[book.id]);
    const paletteCodes = palette && palette[String(pageNumber)];
    if (!page || !Array.isArray(page.colorCodes) || page.colorCodes.length === 0) {
      if (paletteCodes && paletteCodes.length) {
        try {
          db.addPageSymbols(book.id, pageNumber, paletteCodes);
          page = db.getPage(book.id, pageNumber);
        } catch (error) {
          console.error("Could not seed harvested page palette.", error);
        }
      }
    }
    const status = pageStatus(book, pageNumber);
    core.getEl("page-status-select").value = status;
    renderPagePalette(book, pageNumber);
  }

  function renderPagePalette(book, pageNumber) {
    const page = db.getPage ? db.getPage(book.id, pageNumber) : null;
    const codes = page && Array.isArray(page.colorCodes) ? page.colorCodes : [];
    const list = core.getEl("page-codes-list");
    list.innerHTML = "";
    if (!codes.length) {
      list.innerHTML = '<div class="empty-list">Для этой страницы пока нет символов палитры.</div>';
      return;
    }
    const data = db.getState();
    const allMarkers = Array.isArray(data.markers) ? data.markers : [];
    const ownedBrands = getOwnedMarkerBrands(data);
    const ownedMarkers = allMarkers.filter(function (marker) { return ownedBrands.has(marker.brand); });
    if (pagePaletteShowAllMarkers === null) pagePaletteShowAllMarkers = ownedBrands.size === 0;
    const markers = pagePaletteShowAllMarkers ? allMarkers : ownedMarkers;
    const allLabel = "Вся база (" + formatMarkerCount(allMarkers.length) + ")";
    list.innerHTML = '<div class="page-palette-card"><h3>ПАЛИТРА</h3>' +
      '<div class="page-palette-scope" role="group" aria-label="Наборы маркеров">' +
        '<button class="page-palette-scope-button" type="button" data-marker-scope="owned" aria-pressed="' +
          String(!pagePaletteShowAllMarkers) + '">Только мои наборы</button>' +
        '<button class="page-palette-scope-button" type="button" data-marker-scope="all" aria-pressed="' +
          String(pagePaletteShowAllMarkers) + '">' + allLabel + '</button>' +
      '</div>' +
      '<div id="page-palette-grid" class="page-palette-grid"></div>' +
      '<div class="page-symbol-table"><div class="page-symbol-table-head"><span>Символ</span><span>Цветной кружок + маркер</span></div><div id="page-symbol-rows"></div></div></div>';
    list.querySelectorAll("[data-marker-scope]").forEach(function (button) {
      button.addEventListener("click", function () {
        pagePaletteShowAllMarkers = button.dataset.markerScope === "all";
        renderPagePalette(book, pageNumber);
      });
    });
    const grid = core.getEl("page-palette-grid");
    const rows = core.getEl("page-symbol-rows");
    codes.forEach(function (item, index) {
      const match = findTopMarkers(item.hex, 1, markers)[0];
      const badge = accuracyBadge(match ? match.delta : 999);
      const square = document.createElement("button");
      square.type = "button";
      square.className = "page-palette-square";
      square.dataset.symbolIndex = String(index);
      square.style.background = item.hex;
      square.textContent = item.symbol;
      grid.appendChild(square);

      const row = document.createElement("button");
      row.type = "button";
      row.className = "page-symbol-row";
      row.dataset.symbolIndex = String(index);
      row.innerHTML =
        '<span class="page-symbol-key">' + core.escapeHtml(item.symbol) + '</span>' +
        '<span class="page-symbol-match">' +
          '<span class="page-symbol-swatch" style="background:' + core.escapeHtml(item.hex) + '"></span>' +
          '<span class="page-symbol-marker"><strong>' + (match ? core.escapeHtml(match.marker.code) : "—") + '</strong>' +
          '<span>' + (match ? core.escapeHtml(match.marker.brand) : "") + '</span></span>' +
          '<span class="accuracy-badge ' + badge.className + '">' + badge.label + '</span>' +
          '<span class="page-symbol-chevron">⌄</span>' +
        '</span>';
      row.addEventListener("click", function () {
        renderAlternativeMarkers(index, item, row, markers);
      });
      rows.appendChild(row);
    });
  }

  function renderAlternativeMarkers(symbolIndex, item, sourceRow, markers) {
    const existing = sourceRow.nextElementSibling;
    if (existing && existing.classList.contains("page-symbol-alternatives")) {
      existing.remove();
      return;
    }
    const alternatives = findTopMarkers(item.hex, 5, markers);
    const panel = document.createElement("div");
    panel.className = "page-symbol-alternatives";
    alternatives.forEach(function (result) {
      const badge = accuracyBadge(result.delta);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "page-symbol-alternative";
      button.innerHTML =
        '<span class="page-symbol-swatch" style="background:' + core.escapeHtml(result.marker.hex) + '"></span>' +
        '<span><strong>' + core.escapeHtml(result.marker.code) + '</strong><span>' + core.escapeHtml(result.marker.brand) + ' · ' + core.escapeHtml(result.marker.name) + '</span></span>' +
        '<span class="accuracy-badge ' + badge.className + '">' + badge.label + '</span>';
      button.addEventListener("click", function () {
        const book = db.getState().books.find(function (b) { return b.id === state.currentBookId; });
        if (book && db.setPageSymbolOverride) {
          db.setPageSymbolOverride(book.id, currentPageNumber, symbolIndex, result.marker.id);
          renderPagePalette(book, currentPageNumber);
          core.toast("Маркер заменён");
        }
      });
      panel.appendChild(button);
    });
    sourceRow.insertAdjacentElement("afterend", panel);
  }

  function shareCurrentBookPage() {
    const book = db.getState().books.find(function (item) { return item.id === state.currentBookId; });
    if (!book) return;
    const pages = Object.keys(book.pages || {}).filter(function (pageNumber) {
      return /^\d+$/.test(pageNumber) && Number(pageNumber) <= book.totalPages &&
        ["done", "in_progress"].indexOf(pageStatus(book, Number(pageNumber))) !== -1;
    }).sort(function (left, right) { return Number(right) - Number(left); });
    core.openCommunityComposer({
      bookId: book.id,
      pageNumber: pages.length ? Number(pages[0]) : 1
    });
  }

  function renderAddBookCatalog() {
    addBookGrid.innerHTML = "";
    const books = db.BOOK_CATALOG.filter(function (book) {
      const matchCategory = currentCategory === "Все" || bookCategory(book) === currentCategory;
      const matchArtist = currentArtist === "Все авторы" || bookMatchesArtist(book, currentArtist);
      const searchable = normalizeBookText([
        book.titleRu, book.titleIntl, book.series, book.author, book.artist, book.publisher, book.isbn, bookCategory(book)
      ].join(" "));
      const matchSearch = !currentSearch || searchable.indexOf(normalizeBookText(currentSearch).trim()) !== -1;
      return matchCategory && matchArtist && matchSearch;
    });
    const visibleBooks = books.slice(0, visibleCatalogCount);
    const existingBooks = new Set(db.getState().books.map(function (book) { return book.catalogId; }).filter(Boolean));

    visibleBooks.forEach(function (book) {
      const category = bookCategory(book);
      const card = document.createElement("div");
      card.className = "book-cover-card book-catalog-card";
      card.dataset.category = category || "";
      card.dataset.artist = currentArtist !== "Все авторы" ? currentArtist : BOOK_ARTISTS.find(function (artist) {
        return bookMatchesArtist(book, artist);
      }) || "";
      const alreadyAdded = existingBooks.has(book.id);
      card.innerHTML = `
        <div class="book-cover-thumb">${renderIllustratedBookCover(book)}</div>
        <div class="book-cover-card-info">
          <strong>${core.escapeHtml(book.titleRu || book.titleIntl || "Раскраска")}</strong>
          <span>${book.totalPages} стр. · ${core.escapeHtml(category || "Раскраска")}</span>
        </div>
        <button class="secondary-button book-catalog-add" type="button" data-action="add" data-book-id="${core.escapeHtml(book.id)}"${alreadyAdded ? " disabled" : ""}>${alreadyAdded ? "Добавлено ✓" : "Добавить"}</button>
      `;
      attachBookCoverFallback(card);
      const addBtn = card.querySelector("[data-action='add']");
      addBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        try {
          db.addCatalogBook(book.id);
          core.toast("Книга добавлена");
          renderBooks();
          renderAddBookCatalog();
        } catch (error) {
          console.error("Could not add the selected catalog book.", error);
          addBookFeedback.textContent = error.message;
        }
      });
      addBookGrid.appendChild(card);
    });

    if (books.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-list book-catalog-empty";
      empty.textContent = "Книг не найдено";
      const addCustom = document.createElement("button");
      addCustom.className = "primary-button book-catalog-custom-empty";
      addCustom.type = "button";
      addCustom.textContent = "+ Добавить свою раскраску вручную";
      addCustom.addEventListener("click", openCustomBookForm);
      empty.appendChild(addCustom);
      addBookGrid.appendChild(empty);
    } else if (visibleBooks.length < books.length) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "secondary-button book-catalog-more";
      more.textContent = "Показать ещё";
      more.setAttribute("aria-label", "Показать ещё книги каталога");
      more.addEventListener("click", function () {
        visibleCatalogCount += PAGE_SIZE;
        renderAddBookCatalog();
      });
      addBookGrid.appendChild(more);
    }
  }

  function openCustomBookForm() {
    core.closeSheet("bottom-sheet-add-book");
    core.openModal("modal-add-book");
    formAddBook.reset();
    customBookFeedback.textContent = "";
  }

  function renderCategoryPills() {
    addBookCategoryPills.innerHTML = "";
    BOOK_CATEGORIES.forEach(function (category) {
      const pill = document.createElement("button");
      const active = category === currentCategory;
      pill.type = "button";
      pill.className = "series-pill" + (active ? " active" : "");
      pill.textContent = category;
      pill.dataset.category = category;
      pill.setAttribute("aria-pressed", active ? "true" : "false");
      pill.dataset.matchCount = String(category === "Все"
        ? db.BOOK_CATALOG.length
        : db.BOOK_CATALOG.filter(function (book) { return bookCategory(book) === category; }).length);
      pill.addEventListener("click", function () {
        currentCategory = category;
        visibleCatalogCount = PAGE_SIZE;
        addBookFeedback.textContent = "";
        renderCategoryPills();
        renderAddBookCatalog();
      });
      addBookCategoryPills.appendChild(pill);
    });
  }

  function renderArtistPills() {
    addBookArtistPills.innerHTML = "";
    const availableArtists = BOOK_ARTISTS.filter(function (artist) {
      return db.BOOK_CATALOG.some(function (book) { return bookMatchesArtist(book, artist); });
    });
    if (availableArtists.indexOf(currentArtist) === -1) currentArtist = "Все авторы";
    ["Все авторы"].concat(availableArtists).forEach(function (artist) {
      const pill = document.createElement("button");
      const active = artist === currentArtist;
      const matchCount = artist === "Все авторы"
        ? db.BOOK_CATALOG.length
        : db.BOOK_CATALOG.filter(function (book) { return bookMatchesArtist(book, artist); }).length;
      pill.type = "button";
      pill.className = "series-pill" + (active ? " active" : "");
      pill.textContent = artist;
      pill.dataset.artist = artist;
      pill.dataset.matchCount = String(matchCount);
      pill.setAttribute("aria-pressed", active ? "true" : "false");
      pill.addEventListener("click", function () {
        currentArtist = artist;
        visibleCatalogCount = PAGE_SIZE;
        addBookFeedback.textContent = "";
        renderArtistPills();
        renderAddBookCatalog();
      });
      addBookArtistPills.appendChild(pill);
    });
  }

  function compressBookCover(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !file.type || file.type.indexOf("image/") !== 0) {
        reject(new TypeError("Выберите файл изображения."));
        return;
      }
      let objectUrl;
      try {
        objectUrl = URL.createObjectURL(file);
      } catch (error) {
        reject(error);
        return;
      }
      const image = new Image();
      function releaseUrl() {
        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
          objectUrl = null;
        }
      }
      image.onload = function () {
        releaseUrl();
        try {
          const imageWidth = image.naturalWidth || image.width;
          const imageHeight = image.naturalHeight || image.height;
          if (!imageWidth || !imageHeight) throw new Error("Не удалось прочитать размеры изображения.");
          const scale = Math.min(1, 900 / imageWidth, 1200 / imageHeight);
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(imageWidth * scale));
          canvas.height = Math.max(1, Math.round(imageHeight * scale));
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Не удалось обработать фотографию обложки.");
          context.fillStyle = "#FFFFFF";
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        } catch (error) {
          reject(error);
        }
      };
      image.onerror = function () {
        releaseUrl();
        reject(new Error("Не удалось обработать фотографию обложки."));
      };
      try {
        image.src = objectUrl;
      } catch (error) {
        releaseUrl();
        reject(error);
      }
    });
  }

  function saveBookCover() {
    const file = bookCoverFile.files && bookCoverFile.files[0];
    const bookId = state.currentBookId;
    if (!file || !bookId) return;
    bookCoverFeedback.textContent = "";
    compressBookCover(file).then(function (dataUrl) {
      const book = db.setBookCustomCover(bookId, dataUrl);
      renderBooks();
      if (state.currentBookId === bookId) {
        core.getEl("detail-book-cover").innerHTML = renderIllustratedBookCover(book);
      }
      bookCoverFeedback.textContent = i18n.t("Обложка сохранена.");
    }).catch(function (error) {
      console.error("Could not save the selected book cover.", error);
      bookCoverFeedback.textContent = i18n.t("Не удалось сохранить обложку.") + " " + error.message;
    }).finally(function () {
      bookCoverFile.value = "";
    });
  }

  function initAddBookSheet() {
    renderCategoryPills();
    renderArtistPills();
    renderAddBookCatalog();

    addBookSearch.addEventListener("input", function () {
      currentSearch = addBookSearch.value;
      visibleCatalogCount = PAGE_SIZE;
      renderAddBookCatalog();
    });

    addBookCustomBtn.addEventListener("click", openCustomBookForm);

    formAddBook.addEventListener("submit", async function (e) {
      e.preventDefault();
      const title = (formAddBook.querySelector("#book-title") || formAddBook.elements.title).value.trim();
      const pages = Number((formAddBook.querySelector("#book-pages") || formAddBook.elements.pages).value);
      const authorField = formAddBook.querySelector("#book-author");
      const author = (authorField ? authorField.value : (formAddBook.elements.author && formAddBook.elements.author.value) || "").trim();
      const coverFile = formAddBook.elements.cover.files && formAddBook.elements.cover.files[0];
      const submitButton = formAddBook.querySelector('[type="submit"]');
      submitButton.disabled = true;
      try {
        const customCoverDataUrl = coverFile ? await compressBookCover(coverFile) : "";
        db.addBook(title, pages, { author: author, series: author, customCoverDataUrl: customCoverDataUrl });
        core.closeModal("modal-add-book");
        formAddBook.reset();
        addBookFeedback.textContent = "";
        customBookFeedback.textContent = "";
        core.toast("Книга добавлена");
        renderBooks();
      } catch (error) {
        console.error("Could not add the custom book.", error);
        customBookFeedback.textContent = error.message;
      } finally {
        submitButton.disabled = false;
      }
    });

    openAddBookBtn.addEventListener("click", function () {
      core.openSheet("bottom-sheet-add-book");
    });

    bookCoverButton.addEventListener("click", function () {
      if (state.currentBookId) bookCoverFile.click();
    });
    bookCoverFile.addEventListener("change", saveBookCover);
  }

  core.getEl("btn-share-book-page").addEventListener("click", shareCurrentBookPage);

  backButton.addEventListener("click", function () {
    if (!pageDetailView.hidden) {
      if (pageTimerInterval) clearInterval(pageTimerInterval);
      pageTimerInterval = null;
      pageTimerRunning = false;
      pageDetailView.hidden = true;
      bookDetailView.hidden = false;
      state.currentPageNumber = null;
      const book = db.getState().books.find(function (item) { return item.id === state.currentBookId; });
      if (book) renderPages(book);
      return;
    }
    closeBookDetail();
  });

  core.getEl("btn-page-timer").addEventListener("click", function () {
    pageTimerRunning = !pageTimerRunning;
    if (pageTimerRunning) {
      pageTimerInterval = setInterval(function () {
        pageTimerSeconds++;
        renderPageTimer();
      }, 1000);
    } else if (pageTimerInterval) {
      clearInterval(pageTimerInterval);
      pageTimerInterval = null;
    }
    renderPageTimer();
  });
  core.getEl("btn-page-timer-reset").addEventListener("click", function () {
    if (pageTimerInterval) clearInterval(pageTimerInterval);
    pageTimerInterval = null;
    pageTimerRunning = false;
    pageTimerSeconds = 0;
    renderPageTimer();
  });
  core.getEl("page-status-select").addEventListener("change", function (event) {
    if (!state.currentBookId || !currentPageNumber) return;
    try {
      db.setPageStatus(state.currentBookId, currentPageNumber, event.target.value);
      const book = db.getState().books.find(function (item) { return item.id === state.currentBookId; });
      if (book) renderPages(book);
      core.renderProfile();
      core.toast("Статус страницы обновлён");
    } catch (error) {
      console.error("Could not update page status.", error);
      core.toast(error.message, "error");
    }
  });
  core.getEl("btn-edit-page-symbols").addEventListener("click", function () {
    core.getEl("btn-open-add-symbol").click();
  });
  core.getEl("btn-share-page-palette").addEventListener("click", function () {
    const book = db.getState().books.find(function (item) { return item.id === state.currentBookId; });
    const page = book && currentPageNumber && db.getPage(book.id, currentPageNumber);
    if (!book || !page) {
      core.toast("Сначала откройте страницу", "error");
      return;
    }
    if (window.KoloriumCloud && typeof window.KoloriumCloud.shareCommunityPagePalette === "function") {
      window.KoloriumCloud.shareCommunityPagePalette({
        bookId: book.catalogId || book.id,
        bookTitle: book.title || book.titleRu,
        pageNumber: Number(currentPageNumber),
        colorCodes: page.colorCodes || []
      }).then(function () {
        core.toast("Палитра страницы отправлена");
      }).catch(function (error) {
        console.error("Could not share page palette.", error);
        core.toast(error.message || "Не удалось отправить палитру", "error");
      });
    } else {
      core.toast("Облачное подключение недоступно");
    }
  });

window.uiBooksRefresh = renderBooks;
window.uiBooksCloseDetail = closeBookDetail;
window.uiBooksInit = initAddBookSheet;

// Module-level init (jsdom injects scripts after DOM parse)
renderBooks();
initAddBookSheet();
})();
