(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    const db = window.KoloriumDB;
    let state = db.init();
    let activeTab = "books";
    let activeBrand = "All";
    let activeCatalogSeries = "Все";
    let currentBookId = null;
    let currentPageNumber = null;
    let swapSymbolIndex = null;
    let selectedProPlan = "monthly";
    let deskWakeLock = null;
    let scanImage = null;
    let scanPixelCanvas = null;
    let scanLine = null;
    let scanSamples = [];
    let scanPointerStart = null;
    const scanSymbols = "123456789abcdefghijklmnopqrstuvwxyz".split("").concat(["Ω", "Φ", "Σ", "ϟ", "ø", "Δ", "★", "✦"]);

    const elements = {
      headerSubtitle: document.getElementById("header-subtitle"),
      back: document.getElementById("btn-back"),
      booksList: document.getElementById("books-list"),
      bookDetail: document.getElementById("book-detail-view"),
      pageDetail: document.getElementById("page-detail-view"),
      detailTitle: document.getElementById("detail-book-title"),
      detailProgressLabel: document.getElementById("detail-progress-label"),
      detailProgressBar: document.getElementById("detail-progress-bar"),
      pagesGrid: document.getElementById("pages-grid"),
      pageDetailTitle: document.getElementById("page-detail-title"),
      pageStatus: document.getElementById("page-status-select"),
      pageCodesList: document.getElementById("page-codes-list"),
      seedCodes: document.getElementById("btn-seed-demo-codes"),
      brandFilters: document.getElementById("brand-filters"),
      markerSearch: document.getElementById("marker-search"),
      filterInStock: document.getElementById("filter-instock"),
      markersList: document.getElementById("markers-list"),
      markerCount: document.getElementById("marker-count"),
      markerToolbarFeedback: document.getElementById("marker-toolbar-feedback"),
      booksHeading: document.querySelector("#view-books > .section-heading"),
      addMarkerModal: document.getElementById("modal-add-marker"),
      addMarkerForm: document.getElementById("form-add-marker"),
      customMarkerBrand: document.getElementById("custom-marker-brand"),
      customMarkerCode: document.getElementById("custom-marker-code"),
      customMarkerName: document.getElementById("custom-marker-name"),
      customMarkerColor: document.getElementById("custom-marker-color"),
      customMarkerHex: document.getElementById("custom-marker-hex"),
      customMarkerFeedback: document.getElementById("custom-marker-feedback"),
      modal: document.getElementById("modal-add-book"),
      bookTitleInput: document.getElementById("book-title"),
      catalogSearch: document.getElementById("catalog-search"),
      catalogFilters: document.getElementById("catalog-series-filters"),
      catalogList: document.getElementById("catalog-book-list"),
      catalogFeedback: document.getElementById("catalog-feedback"),
      paywallModal: document.getElementById("modal-pro-paywall"),
      purchaseFeedback: document.getElementById("pro-purchase-feedback"),
      promoFeedback: document.getElementById("promo-feedback"),
      scanModal: document.getElementById("modal-scan-strip"),
      scanFile: document.getElementById("scan-strip-file"),
      scanCanvas: document.getElementById("scan-canvas"),
      scanSquareCount: document.getElementById("scan-square-count"),
      scanRowButton: document.getElementById("btn-sample-scan-row"),
      scanPreview: document.getElementById("scan-swatch-preview"),
      scanFeedback: document.getElementById("scan-feedback"),
      saveScanButton: document.getElementById("btn-save-scan-swatches"),
      publishFeedback: document.getElementById("publish-feedback"),
      addWorkModal: document.getElementById("modal-add-work"),
      workBook: document.getElementById("work-book"),
      workPage: document.getElementById("work-page"),
      workPhoto: document.getElementById("work-photo"),
      workFeedback: document.getElementById("work-feedback"),
      galleryEmpty: document.getElementById("gallery-empty"),
      galleryGrid: document.getElementById("gallery-grid"),
      galleryDoneCount: document.getElementById("gallery-done-count"),
      pageCodeFeedback: document.getElementById("page-code-feedback"),
      importCodeModal: document.getElementById("modal-import-code"),
      importCodeInput: document.getElementById("import-page-code"),
      importCodeFeedback: document.getElementById("import-code-feedback"),
      addSymbolModal: document.getElementById("modal-add-symbol"),
      swapMarkerModal: document.getElementById("modal-swap-marker"),
      symbolInput: document.getElementById("symbol-input"),
      symbolColor: document.getElementById("symbol-color"),
      symbolHex: document.getElementById("symbol-hex"),
      swapMarkerList: document.getElementById("swap-marker-list"),
      resetFeedback: document.getElementById("reset-feedback"),
      checklistInStock: document.getElementById("checklist-in-stock"),
      checklistToBuy: document.getElementById("checklist-to-buy"),
      deskModeButton: document.getElementById("btn-desk-mode"),
      deskModeFeedback: document.getElementById("desk-mode-feedback"),
      backupFile: document.getElementById("backup-file-input"),
      backupFeedback: document.getElementById("backup-feedback")
    };

    function doneCount(book) {
      return Object.keys(book.pages || {}).filter(function (page) {
        return book.pages[page] && book.pages[page].status === "done" && /^\d+$/.test(page);
      }).length;
    }

    function renderBooks() {
      elements.booksList.innerHTML = "";
      if (!state.books.length) {
        elements.booksList.innerHTML = '<div class="empty-list">Пока нет книг. Добавь свой первый том!</div>';
        return;
      }
      state.books.forEach(function (book) {
        const completed = doneCount(book);
        const percentage = Math.min(100, Math.round((completed / book.totalPages) * 100));
        const card = document.createElement("article");
        card.className = "book-card";
        card.innerHTML =
          '<div class="book-card-main">' +
            '<div class="book-cover" style="background:' + book.coverGradient + '" aria-hidden="true">К</div>' +
            '<div class="book-info">' +
              '<h2 class="book-title"></h2>' +
              '<div class="progress-track"><span style="width:' + percentage + '%"></span></div>' +
              '<div class="book-progress-row"><span>' + completed + ' / ' + book.totalPages + ' стр.</span><span>' + percentage + '%</span></div>' +
            '</div>' +
            '<button class="book-open" type="button" data-open-book="' + escapeAttribute(book.id) + '" aria-label="Открыть книгу">›</button>' +
          '</div>';
        card.querySelector(".book-title").textContent = book.title;
        elements.booksList.appendChild(card);
      });
    }

    function renderCatalogFilters() {
      const series = ["Все"].concat(Array.from(new Set(db.BOOK_CATALOG.map(function (item) { return item.series; }))));
      elements.catalogFilters.innerHTML = "";
      series.forEach(function (name) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "filter-pill" + (activeCatalogSeries === name ? " active" : "");
        button.dataset.catalogSeries = name;
        button.setAttribute("aria-pressed", activeCatalogSeries === name ? "true" : "false");
        button.textContent = name;
        elements.catalogFilters.appendChild(button);
      });
    }

    function renderCatalog() {
      const query = elements.catalogSearch.value.trim().toLocaleLowerCase("ru");
      const books = db.BOOK_CATALOG.filter(function (book) {
        return (activeCatalogSeries === "Все" || book.series === activeCatalogSeries) &&
          (!query || book.title.toLocaleLowerCase("ru").includes(query));
      });
      elements.catalogList.innerHTML = "";
      if (!books.length) {
        elements.catalogList.innerHTML = '<div class="empty-list">Книги не найдены</div>';
        return;
      }
      books.forEach(function (book) {
        const alreadyAdded = state.books.some(function (item) { return item.catalogId === book.id; });
        const row = document.createElement("article");
        row.className = "catalog-book-row";
        const info = document.createElement("div");
        info.className = "catalog-book-info";
        const title = document.createElement("strong");
        title.textContent = book.title;
        const series = document.createElement("span");
        series.textContent = book.series + " · " + book.totalPages + " стр.";
        info.appendChild(title);
        info.appendChild(series);
        const button = document.createElement("button");
        button.type = "button";
        button.className = alreadyAdded ? "secondary-button" : "primary-button";
        button.dataset.catalogBook = book.id;
        button.disabled = alreadyAdded;
        button.textContent = alreadyAdded ? "Добавлена" : "Выбрать";
        row.appendChild(info);
        row.appendChild(button);
        elements.catalogList.appendChild(row);
      });
    }

    function openBookPicker() {
      if (!db.hasProAccess() && state.books.length >= 2) {
        elements.paywallModal.hidden = false;
        elements.purchaseFeedback.textContent = "";
        elements.promoFeedback.textContent = "";
        return;
      }
      activeCatalogSeries = "Все";
      elements.catalogSearch.value = "";
      elements.catalogFeedback.textContent = "";
      document.getElementById("panel-catalog").hidden = false;
      document.getElementById("panel-custom").hidden = true;
      document.getElementById("tab-catalog").classList.add("active");
      document.getElementById("tab-catalog").setAttribute("aria-selected", "true");
      document.getElementById("tab-custom").classList.remove("active");
      document.getElementById("tab-custom").setAttribute("aria-selected", "false");
      renderCatalogFilters();
      renderCatalog();
      elements.modal.hidden = false;
    }

    function openBookDetail(bookId) {
      const book = state.books.find(function (item) { return item.id === bookId; });
      if (!book) return;
      currentBookId = bookId;
      elements.booksList.hidden = true;
      elements.booksHeading.hidden = true;
      elements.bookDetail.hidden = false;
      elements.back.hidden = false;
      elements.headerSubtitle.textContent = "Страницы раскраски";
      renderBookDetail(book);
    }

    function renderBookDetail(book) {
      elements.detailTitle.textContent = book.title;
      const completed = doneCount(book);
      const percentage = Math.min(100, Math.round((completed / book.totalPages) * 100));
      elements.detailProgressLabel.textContent = completed + " / " + book.totalPages + " стр.";
      elements.detailProgressBar.style.width = percentage + "%";
      elements.pagesGrid.innerHTML = "";
      const pageNumbers = [];
      for (let page = 1; page <= book.totalPages; page += 1) pageNumbers.push(String(page));
      if (book.id === "book-disney-hm") pageNumbers.push("39-40");
      pageNumbers.forEach(function (pageNumber) {
        const page = book.pages && book.pages[pageNumber];
        const status = page && page.status ? page.status : "none";
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "page-cell " + status + (pageNumber === "39-40" ? " special" : "");
        cell.dataset.pageNumber = pageNumber;
        cell.setAttribute("aria-label", "Страница " + pageNumber + ", " + statusLabel(status) + ". Открыть страницу.");
        cell.innerHTML = '<span class="page-number"></span><span class="page-status"></span>';
        cell.querySelector(".page-number").textContent = pageNumber;
        cell.querySelector(".page-status").textContent = statusLabel(status);
        elements.pagesGrid.appendChild(cell);
      });
    }

    function renderGallery() {
      const artworks = Array.isArray(state.artworks) ? state.artworks : [];
      elements.galleryDoneCount.textContent = artworks.length;
      elements.galleryEmpty.hidden = artworks.length > 0;
      elements.galleryGrid.innerHTML = "";
      artworks.forEach(function (artwork) {
        const card = document.createElement("article");
        card.className = "gallery-card";
        const photo = document.createElement("img");
        photo.className = "gallery-photo";
        photo.src = artwork.photoDataUrl;
        photo.alt = (artwork.bookTitle || "Раскраска") + ", страница " + artwork.pageNumber;
        photo.loading = "lazy";
        const info = document.createElement("div");
        info.className = "gallery-card-info";
        const title = document.createElement("h2");
        title.className = "gallery-book-title";
        title.textContent = artwork.bookTitle || "Раскраска";
        const page = document.createElement("span");
        page.className = "gallery-page";
        page.textContent = "Страница " + artwork.pageNumber;
        info.appendChild(title);
        info.appendChild(page);
        if (artwork.durationText) {
          const duration = document.createElement("span");
          duration.className = "gallery-duration";
          duration.textContent = artwork.durationText;
          info.appendChild(duration);
        }
        if (artwork.notes) {
          const note = document.createElement("p");
          note.className = "gallery-note";
          note.textContent = artwork.notes;
          info.appendChild(note);
        }
        const date = document.createElement("time");
        date.className = "gallery-date";
        date.dateTime = artwork.completedAt || "";
        const completedAt = new Date(artwork.completedAt);
        date.textContent = Number.isNaN(completedAt.getTime())
          ? ""
          : completedAt.toLocaleDateString("ru-RU");
        info.appendChild(date);
        const remove = document.createElement("button");
        remove.className = "gallery-delete";
        remove.type = "button";
        remove.dataset.deleteArtwork = artwork.id;
        remove.textContent = "Удалить";
        info.appendChild(remove);
        card.appendChild(photo);
        card.appendChild(info);
        elements.galleryGrid.appendChild(card);
      });
    }

    function renderWorkBookOptions() {
      elements.workBook.innerHTML = "";
      if (!state.books.length) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "Сначала добавь книгу";
        option.disabled = true;
        option.selected = true;
        elements.workBook.appendChild(option);
        elements.workPage.disabled = true;
        return;
      }
      state.books.forEach(function (book, index) {
        const option = document.createElement("option");
        option.value = book.id;
        option.textContent = book.title;
        elements.workBook.appendChild(option);
        if (index === 0) option.selected = true;
      });
      elements.workPage.disabled = false;
      updateWorkPageLimit();
    }

    function updateWorkPageLimit() {
      const book = state.books.find(function (item) { return item.id === elements.workBook.value; });
      if (book) elements.workPage.max = String(book.totalPages);
    }

    function compressWorkPhoto(file) {
      return new Promise(function (resolve, reject) {
        if (!file || !file.type || file.type.indexOf("image/") !== 0) {
          reject(new TypeError("Выберите файл изображения."));
          return;
        }
        const image = new Image();
        const objectUrl = URL.createObjectURL(file);
        image.onload = function () {
          URL.revokeObjectURL(objectUrl);
          if (!image.naturalWidth || !image.naturalHeight) {
            reject(new Error("В выбранном файле не найдено изображение."));
            return;
          }
          const width = Math.min(image.naturalWidth, 800);
          const height = Math.max(1, Math.round(image.naturalHeight * width / image.naturalWidth));
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext("2d");
          if (!context) {
            reject(new Error("Не удалось подготовить фотографию."));
            return;
          }
          context.fillStyle = "#FFFFFF";
          context.fillRect(0, 0, width, height);
          context.drawImage(image, 0, 0, width, height);
          try {
            resolve(canvas.toDataURL("image/jpeg", 0.75));
          } catch (error) {
            reject(error);
          }
        };
        image.onerror = function () {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Не удалось прочитать фотографию."));
        };
        image.src = objectUrl;
      });
    }

    function scanCanvasPoint(event) {
      const rect = elements.scanCanvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(elements.scanCanvas.width - 1, (event.clientX - rect.left) * elements.scanCanvas.width / rect.width)),
        y: Math.max(0, Math.min(elements.scanCanvas.height - 1, (event.clientY - rect.top) * elements.scanCanvas.height / rect.height))
      };
    }

    function drawScanCanvas() {
      if (!scanImage) return;
      const context = elements.scanCanvas.getContext("2d");
      context.clearRect(0, 0, elements.scanCanvas.width, elements.scanCanvas.height);
      context.drawImage(scanImage, 0, 0, elements.scanCanvas.width, elements.scanCanvas.height);
      if (!scanLine && !scanPointerStart) return;
      const line = scanPointerStart
        ? { start: scanPointerStart, end: scanPointerStart }
        : scanLine;
      context.strokeStyle = "#FFFFFF";
      context.lineWidth = Math.max(2, elements.scanCanvas.width / 300);
      context.beginPath();
      context.moveTo(line.start.x, line.start.y);
      context.lineTo(line.end.x, line.end.y);
      context.stroke();
      context.strokeStyle = "#D9776C";
      context.lineWidth = Math.max(1, elements.scanCanvas.width / 600);
      context.setLineDash([6, 4]);
      context.beginPath();
      context.moveTo(line.start.x, line.start.y);
      context.lineTo(line.end.x, line.end.y);
      context.stroke();
      context.setLineDash([]);
    }

    function sampleScanColor(point) {
      const context = scanPixelCanvas.getContext("2d");
      const centerX = Math.round(point.x);
      const centerY = Math.round(point.y);
      const startX = Math.max(0, Math.min(scanPixelCanvas.width - 5, centerX - 2));
      const startY = Math.max(0, Math.min(scanPixelCanvas.height - 5, centerY - 2));
      const pixels = context.getImageData(startX, startY, Math.min(5, scanPixelCanvas.width), Math.min(5, scanPixelCanvas.height)).data;
      let red = 0;
      let green = 0;
      let blue = 0;
      let count = 0;
      for (let index = 0; index < pixels.length; index += 4) {
        if (pixels[index + 3] === 0) continue;
        red += pixels[index];
        green += pixels[index + 1];
        blue += pixels[index + 2];
        count += 1;
      }
      if (!count) throw new Error("Не удалось считать цвет из фотографии.");
      return "#" + [red, green, blue].map(function (value) {
        return Math.round(value / count).toString(16).padStart(2, "0");
      }).join("").toUpperCase();
    }

    function renderScanPreview() {
      elements.scanPreview.innerHTML = "";
      elements.saveScanButton.disabled = scanSamples.length === 0;
      scanSamples.forEach(function (sample, index) {
        const match = findBestMarkers(sample.hex, 1)[0];
        const chip = document.createElement("article");
        chip.className = "scan-preview-chip";
        const swatch = document.createElement("span");
        swatch.className = "scan-preview-swatch";
        swatch.style.backgroundColor = sample.hex;
        const info = document.createElement("span");
        info.className = "scan-preview-info";
        const symbol = document.createElement("strong");
        symbol.textContent = sample.symbol;
        const code = document.createElement("span");
        code.textContent = match ? match.marker.code + " · " + match.marker.brand : sample.hex;
        info.appendChild(symbol);
        info.appendChild(code);
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "scan-preview-remove";
        remove.dataset.removeScanSample = String(index);
        remove.setAttribute("aria-label", "Убрать образец " + sample.symbol);
        remove.textContent = "×";
        chip.appendChild(swatch);
        chip.appendChild(info);
        chip.appendChild(remove);
        elements.scanPreview.appendChild(chip);
      });
    }

    function nextScanSymbol(index) {
      const book = state.books.find(function (item) { return item.id === currentBookId; });
      const page = book && book.pages && book.pages[currentPageNumber];
      const existingCount = page && Array.isArray(page.colorCodes) ? page.colorCodes.length : 0;
      return scanSymbols[(existingCount + index) % scanSymbols.length];
    }

    function openScanStrip() {
      scanImage = null;
      scanPixelCanvas = null;
      scanLine = null;
      scanPointerStart = null;
      scanSamples = [];
      elements.scanFile.value = "";
      elements.scanFeedback.textContent = "";
      elements.scanRowButton.disabled = true;
      elements.saveScanButton.disabled = true;
      elements.scanPreview.innerHTML = "";
      elements.scanCanvas.width = 0;
      elements.scanCanvas.height = 0;
      elements.scanModal.hidden = false;
      elements.scanFile.focus();
    }

    async function loadScanStrip(file) {
      if (!file) return;
      elements.scanFeedback.textContent = "";
      try {
        const photoDataUrl = await compressWorkPhoto(file);
        const image = new Image();
        image.onload = function () {
          const ratio = Math.min(1, 800 / image.naturalWidth);
          elements.scanCanvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
          elements.scanCanvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
          scanImage = image;
          scanPixelCanvas = document.createElement("canvas");
          scanPixelCanvas.width = elements.scanCanvas.width;
          scanPixelCanvas.height = elements.scanCanvas.height;
          const pixelContext = scanPixelCanvas.getContext("2d", { willReadFrequently: true });
          if (!pixelContext) {
            elements.scanFeedback.textContent = "Не удалось подготовить фото для считывания цветов.";
            return;
          }
          pixelContext.drawImage(image, 0, 0, scanPixelCanvas.width, scanPixelCanvas.height);
          scanLine = null;
          scanSamples = [];
          drawScanCanvas();
          elements.scanRowButton.disabled = false;
          try {
            db.savePageScanPhoto(currentBookId, currentPageNumber, photoDataUrl);
            state = db.getState();
            elements.scanFeedback.textContent = "Фото таблицы прикреплено к странице.";
          } catch (error) {
            console.error("Не удалось сохранить фото таблицы кодов.", error);
            elements.scanFeedback.textContent = "Не удалось сохранить фото: " + error.message;
          }
          renderScanPreview();
        };
        image.onerror = function () {
          elements.scanFeedback.textContent = "Не удалось открыть выбранное фото.";
        };
        image.src = photoDataUrl;
      } catch (error) {
        console.error("Не удалось обработать фото таблицы кодов.", error);
        elements.scanFeedback.textContent = "Не удалось обработать фото: " + error.message;
      }
    }

    function sampleScanRow() {
      if (!scanImage || !scanLine) return;
      const count = Number(elements.scanSquareCount.value);
      if (!Number.isInteger(count) || count < 5 || count > 40) {
        elements.scanFeedback.textContent = "Укажите от 5 до 40 цветовых квадратов.";
        return;
      }
      if (Math.hypot(scanLine.end.x - scanLine.start.x, scanLine.end.y - scanLine.start.y) < 8) {
        elements.scanFeedback.textContent = "Протяните линию через центры цветовых квадратов.";
        return;
      }
      try {
        scanSamples = [];
        for (let index = 0; index < count; index += 1) {
          const ratio = count === 1 ? 0 : index / (count - 1);
          const point = {
            x: scanLine.start.x + (scanLine.end.x - scanLine.start.x) * ratio,
            y: scanLine.start.y + (scanLine.end.y - scanLine.start.y) * ratio
          };
          scanSamples.push({ symbol: nextScanSymbol(index), hex: sampleScanColor(point) });
        }
        elements.scanFeedback.textContent = "Ряд считан. Проверь образцы и добавь их на страницу.";
        renderScanPreview();
      } catch (error) {
        console.error("Не удалось считать цвета с фотографии.", error);
        elements.scanFeedback.textContent = error.message;
      }
    }

    function encodePageCode(value) {
      return window.btoa(unescape(encodeURIComponent(JSON.stringify(value))));
    }

    function decodePageCode(value) {
      return JSON.parse(decodeURIComponent(escape(window.atob(value.trim()))));
    }

    function hexToRgb(hex) {
      const value = String(hex || "").replace(/^#/, "");
      if (!/^[0-9a-f]{6}$/i.test(value)) return null;
      return {
        r: parseInt(value.slice(0, 2), 16),
        g: parseInt(value.slice(2, 4), 16),
        b: parseInt(value.slice(4, 6), 16)
      };
    }

    function rgbToLab(r, g, b) {
      function linearize(value) {
        value /= 255;
        return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
      }
      const red = linearize(r);
      const green = linearize(g);
      const blue = linearize(b);
      const x = (red * 0.4124 + green * 0.3576 + blue * 0.1805) / 0.95047;
      const y = (red * 0.2126 + green * 0.7152 + blue * 0.0722);
      const z = (red * 0.0193 + green * 0.1192 + blue * 0.9505) / 1.08883;
      function pivot(value) {
        return value > 0.008856 ? Math.pow(value, 1 / 3) : (7.787 * value) + 16 / 116;
      }
      const fx = pivot(x);
      const fy = pivot(y);
      const fz = pivot(z);
      return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
    }

    function deltaE76(lab1, lab2) {
      const lightness = lab1.L - lab2.L;
      const greenRed = lab1.a - lab2.a;
      const blueYellow = lab1.b - lab2.b;
      return Math.sqrt(lightness * lightness + greenRed * greenRed + blueYellow * blueYellow);
    }

    function findBestMarkers(targetHex, limit) {
      const targetRgb = hexToRgb(targetHex);
      if (!targetRgb) return [];
      const targetLab = rgbToLab(targetRgb.r, targetRgb.g, targetRgb.b);
      const available = state.markers.filter(function (marker) {
        return marker.inStock === true && marker.isDry === false;
      });
      const isFallback = available.length === 0;
      const candidates = isFallback
        ? state.markers.filter(function (marker) { return !marker.isDry; })
        : available;
      return candidates.map(function (marker) {
        const rgb = hexToRgb(marker.hex);
        if (!rgb) return null;
        const distance = deltaE76(targetLab, rgbToLab(rgb.r, rgb.g, rgb.b));
        return {
          marker: marker,
          matchPct: Math.max(1, Math.min(100, Math.round(100 - distance * 1.15))),
          deltaE: distance,
          isFallback: isFallback
        };
      }).filter(Boolean).sort(function (a, b) {
        return a.deltaE - b.deltaE;
      }).slice(0, limit === undefined ? 4 : limit);
    }

    function openPageDetail(pageNumber) {
      const book = state.books.find(function (item) { return item.id === currentBookId; });
      if (!book) return;
      currentPageNumber = String(pageNumber);
      elements.publishFeedback.textContent = "";
      elements.bookDetail.hidden = true;
      elements.booksHeading.hidden = true;
      elements.pageDetail.hidden = false;
      elements.back.hidden = false;
      elements.headerSubtitle.textContent = "Страница " + currentPageNumber;
      renderPageDetail(book);
    }

    function renderPageDetail(book) {
      const page = (book.pages && book.pages[currentPageNumber]) || { status: "none", colorCodes: [] };
      const codes = Array.isArray(page.colorCodes) ? page.colorCodes : [];
      const previousPositions = new Map();
      elements.pageCodesList.querySelectorAll(".page-code-row").forEach(function (row) {
        previousPositions.set(row.dataset.codeIndex, row.getBoundingClientRect().top);
      });
      elements.pageDetailTitle.textContent = "Страница " + currentPageNumber;
      elements.pageStatus.value = page.status || "none";
      const publishButton = document.getElementById("btn-publish-page");
      publishButton.disabled = Boolean(page.isPublished);
      publishButton.textContent = page.isPublished ? "Страница опубликована" : "Опубликовать в общую базу (+1 к Про)";
      elements.seedCodes.hidden = codes.length > 0;
      elements.pageCodesList.innerHTML = "";
      if (!codes.length) {
        elements.pageCodesList.innerHTML = '<div class="empty-list">Добавь символы или загрузи готовый код для этой страницы.</div>';
        return;
      }
      codes.map(function (item, index) {
        return { item: item, index: index };
      }).sort(function (a, b) {
        return Number(Boolean(a.item.painted)) - Number(Boolean(b.item.painted)) || a.index - b.index;
      }).forEach(function (entry) {
        const item = entry.item;
        const match = findBestMarkers(item.hex, 1)[0];
        const overridden = item.overrideMarkerId && state.markers.find(function (marker) {
          return marker.id === item.overrideMarkerId;
        });
        const chosen = overridden || (match && match.marker);
        const chosenRgb = chosen && hexToRgb(chosen.hex);
        const targetRgb = hexToRgb(item.hex);
        const chosenDelta = chosenRgb && targetRgb
          ? deltaE76(rgbToLab(targetRgb.r, targetRgb.g, targetRgb.b), rgbToLab(chosenRgb.r, chosenRgb.g, chosenRgb.b))
          : null;
        const matchPct = chosenDelta === null
          ? 0
          : Math.max(1, Math.min(100, Math.round(100 - chosenDelta * 1.15)));
        const row = document.createElement("article");
        row.className = "page-code-row" + (item.painted ? " painted" : "");
        row.dataset.codeIndex = entry.index;
        row.innerHTML =
          '<div class="target-color"><span class="symbol-badge"></span><span class="target-swatch"></span><span class="target-hex"></span></div>' +
          '<span class="code-arrow" aria-hidden="true">→</span>' +
          '<div class="matched-marker"></div>' +
          '<div class="page-code-actions">' +
            '<button class="swap-button" type="button" data-swap-symbol="' + entry.index + '" aria-label="Подобрать другой маркер">↻<span>Аналог</span></button>' +
            '<button class="painted-button' + (item.painted ? " is-painted" : "") + '" type="button" data-toggle-painted="' + entry.index + '" aria-label="' + (item.painted ? "Снять отметку" : "Отметить раскрашенным") + '">' + (item.painted ? "✓" : "○") + '</button>' +
          '</div>';
        row.querySelector(".symbol-badge").textContent = item.symbol;
        row.querySelector(".target-swatch").style.backgroundColor = item.hex;
        row.querySelector(".target-hex").textContent = item.hex;
        if (chosen) {
          row.querySelector(".matched-marker").innerHTML =
            '<span class="marker-match-swatch"></span><div class="marker-match-info">' +
              '<strong class="matched-code"></strong><span class="matched-brand"></span><span class="matched-name"></span>' +
            '</div><span class="match-badge"></span>';
          row.querySelector(".marker-match-swatch").style.backgroundColor = chosen.hex;
          row.querySelector(".matched-code").textContent = chosen.code;
          row.querySelector(".matched-brand").textContent = chosen.brand;
          row.querySelector(".matched-name").textContent = chosen.name;
          row.querySelector(".match-badge").textContent = matchPct + "%";
          if (match && match.isFallback && !overridden) {
            row.querySelector(".matched-brand").textContent += " · аналог";
          }
        } else {
          row.querySelector(".matched-marker").innerHTML = '<span class="no-marker-match">Нет подходящего маркера</span>';
        }
        elements.pageCodesList.appendChild(row);
      });
      elements.pageCodesList.querySelectorAll(".page-code-row").forEach(function (row) {
        const previousTop = previousPositions.get(row.dataset.codeIndex);
        if (previousTop === undefined) return;
        const offset = previousTop - row.getBoundingClientRect().top;
        if (!offset) return;
        row.style.transform = "translateY(" + offset + "px)";
        requestAnimationFrame(function () { row.style.transform = ""; });
      });
    }

    function renderSwapMarkers(symbolIndex) {
      const book = state.books.find(function (item) { return item.id === currentBookId; });
      const page = book && book.pages && book.pages[currentPageNumber];
      const item = page && page.colorCodes[symbolIndex];
      if (!item) return;
      swapSymbolIndex = symbolIndex;
      const alternatives = findBestMarkers(item.hex, 4);
      const targetMarker = findBestMarkers(item.hex, 1)[0];
      if (targetMarker) {
        const searchUrl = "https://yandex.ru/search/?text=" + encodeURIComponent(
          targetMarker.marker.brand + " маркеры " + targetMarker.marker.code
        );
        document.getElementById("affiliate-marker-link").href = searchUrl;
        document.getElementById("swap-affiliate-link").href = searchUrl;
      }
      elements.swapMarkerList.innerHTML = "";
      if (!alternatives.length) {
        elements.swapMarkerList.innerHTML = '<div class="empty-list">Нет маркеров для подбора. Добавь маркеры в свою коллекцию.</div>';
      } else {
        alternatives.forEach(function (result) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "swap-marker-option";
          button.dataset.swapMarkerId = result.marker.id;
          button.innerHTML = '<span class="marker-match-swatch"></span><span class="swap-marker-info"><strong class="swap-code"></strong><span class="swap-brand"></span><span class="swap-name"></span></span><span class="match-badge"></span>';
          button.querySelector(".marker-match-swatch").style.backgroundColor = result.marker.hex;
          button.querySelector(".swap-code").textContent = result.marker.code;
          button.querySelector(".swap-brand").textContent = result.marker.brand;
          button.querySelector(".swap-name").textContent = result.marker.name;
          button.querySelector(".match-badge").textContent = result.matchPct + "%";
          elements.swapMarkerList.appendChild(button);
        });
      }
      elements.swapMarkerModal.hidden = false;
    }

    function renderBrandFilters() {
      const brands = ["All"].concat(state.brands);
      elements.brandFilters.innerHTML = "";
      brands.forEach(function (brand) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "filter-pill" + (activeBrand === brand ? " active" : "");
        button.dataset.brand = brand;
        button.textContent = brand === "All" ? "Все" : brand;
        button.setAttribute("aria-pressed", activeBrand === brand ? "true" : "false");
        elements.brandFilters.appendChild(button);
      });
    }

    function renderMarkers() {
      const query = elements.markerSearch.value.trim().toLocaleLowerCase("ru");
      const markers = state.markers.filter(function (marker) {
        const brandMatches = activeBrand === "All" || marker.brand === activeBrand;
        const queryMatches = !query || marker.code.toLocaleLowerCase("ru").includes(query) || marker.name.toLocaleLowerCase("ru").includes(query);
        return brandMatches && queryMatches && (!elements.filterInStock.checked || marker.inStock);
      });
      elements.markerCount.textContent = markers.length + " шт.";
      elements.markersList.innerHTML = "";
      if (!markers.length) {
        elements.markersList.innerHTML = '<div class="empty-list">Маркеры не найдены</div>';
        return;
      }
      markers.forEach(function (marker) {
        const row = document.createElement("article");
        row.className = "marker-row";
        row.innerHTML =
          '<span class="marker-swatch' + (marker.isDry ? " is-dry" : "") + '" style="background-color:' + escapeAttribute(marker.hex) + '" aria-label="Цвет ' + escapeAttribute(marker.hex) + '"></span>' +
          '<div class="marker-info"><div class="marker-code"><span class="marker-code-value"></span><span class="brand-badge"></span></div><div class="marker-name"></div></div>' +
          '<div class="marker-actions">' +
            '<button class="marker-toggle' + (marker.inStock ? " stock-on" : "") + '" type="button" data-marker-stock="' + escapeAttribute(marker.id) + '" aria-pressed="' + marker.inStock + '"><span>' + (marker.inStock ? "✓" : "+") + '</span>В наличии</button>' +
            '<button class="marker-toggle' + (marker.isDry ? " dry-on" : "") + '" type="button" data-marker-dry="' + escapeAttribute(marker.id) + '" aria-pressed="' + marker.isDry + '"><span>' + (marker.isDry ? "×" : "⌁") + '</span>Засох</button>' +
          '</div>';
        row.querySelector(".marker-code-value").textContent = marker.code;
        row.querySelector(".brand-badge").textContent = marker.brand;
        row.querySelector(".marker-name").textContent = marker.name;
        elements.markersList.appendChild(row);
      });
    }

    function renderProfile() {
      document.getElementById("stat-total").textContent = state.markers.length;
      document.getElementById("stat-instock").textContent = state.markers.filter(function (marker) { return marker.inStock; }).length;
      document.getElementById("stat-dry").textContent = state.markers.filter(function (marker) { return marker.isDry; }).length;
      elements.galleryDoneCount.textContent = Array.isArray(state.artworks) ? state.artworks.length : 0;
      const publishedCount = Number(state.publishedPagesCount) || 0;
      const progress = Math.min(100, Math.round(publishedCount / 5 * 100));
      document.getElementById("reward-count").textContent = Math.min(publishedCount, 5) + " / 5";
      document.getElementById("reward-copy").textContent =
        "Бонус за вклад: " + Math.min(publishedCount, 5) + " / 5 страниц до бесплатного месяца Колориум Про";
      document.getElementById("reward-progress").style.width = progress + "%";
      const proStatus = document.getElementById("pro-status");
      if (db.hasProAccess()) {
        proStatus.textContent = state.proExpiresAt
          ? "Про активен до " + new Date(state.proExpiresAt).toLocaleDateString("ru-RU")
          : "Колориум Про активен";
      } else {
        proStatus.textContent = "";
      }
    }

    function switchTab(tabName) {
      const view = document.querySelector('[data-view="' + tabName + '"]');
      if (!view) return;
      if (elements.pageDetail.classList.contains("desk-mode")) toggleDeskMode();
      activeTab = tabName;
      currentBookId = null;
      currentPageNumber = null;
      document.querySelectorAll("[data-view]").forEach(function (section) {
        const active = section.dataset.view === tabName;
        section.classList.toggle("active", active);
        section.hidden = !active;
      });
      document.querySelectorAll("[data-tab]").forEach(function (button) {
        const active = button.dataset.tab === tabName;
        button.classList.toggle("active", active);
        if (active) button.setAttribute("aria-current", "page");
        else button.removeAttribute("aria-current");
      });
      elements.back.hidden = true;
      elements.booksHeading.hidden = false;
      elements.headerSubtitle.textContent = "Твоя творческая коллекция";
      elements.booksList.hidden = false;
      elements.bookDetail.hidden = true;
      elements.pageDetail.hidden = true;
      if (tabName === "markers") {
        renderBrandFilters();
        renderMarkers();
      } else if (tabName === "profile") renderProfile();
      else if (tabName === "gallery") renderGallery();
      else if (tabName === "books") renderBooks();
    }

    function closeModal(modal) {
      (modal || elements.modal).hidden = true;
    }

    function renderChecklist() {
      const book = state.books.find(function (item) { return item.id === currentBookId; });
      const page = book && book.pages && book.pages[currentPageNumber];
      const codes = page && Array.isArray(page.colorCodes) ? page.colorCodes : [];
      elements.checklistInStock.innerHTML = "";
      elements.checklistToBuy.innerHTML = "";
      if (!codes.length) {
        elements.checklistInStock.innerHTML = '<p class="checklist-empty">На этой странице пока нет кодов цветов.</p>';
        return;
      }
      codes.forEach(function (item) {
        const override = item.overrideMarkerId && state.markers.find(function (marker) {
          return marker.id === item.overrideMarkerId;
        });
        const match = override ? { marker: override, matchPct: 0 } : findBestMarkers(item.hex, 1)[0];
        const marker = match && match.marker;
        let matchPct = match && match.matchPct;
        if (override) {
          const targetRgb = hexToRgb(item.hex);
          const markerRgb = hexToRgb(marker.hex);
          const distance = deltaE76(
            rgbToLab(targetRgb.r, targetRgb.g, targetRgb.b),
            rgbToLab(markerRgb.r, markerRgb.g, markerRgb.b)
          );
          matchPct = Math.max(1, Math.min(100, Math.round(100 - distance * 1.15)));
        }
        const available = marker && marker.inStock && !marker.isDry && matchPct >= 85;
        const row = document.createElement("div");
        row.className = "checklist-item";
        const swatch = document.createElement("span");
        swatch.className = "checklist-swatch";
        swatch.style.backgroundColor = item.hex;
        const description = document.createElement("span");
        description.className = "checklist-description";
        const symbol = document.createElement("strong");
        symbol.textContent = item.symbol;
        const details = document.createElement("span");
        details.textContent = marker
          ? marker.brand + " " + marker.code + " · " + (matchPct || 0) + "%"
          : "Подходящий маркер не найден";
        description.appendChild(symbol);
        description.appendChild(details);
        row.appendChild(swatch);
        row.appendChild(description);
        (available ? elements.checklistInStock : elements.checklistToBuy).appendChild(row);
      });
      [elements.checklistInStock, elements.checklistToBuy].forEach(function (container) {
        if (!container.children.length) {
          const empty = document.createElement("p");
          empty.className = "checklist-empty";
          empty.textContent = "Нет маркеров в этой группе.";
          container.appendChild(empty);
        }
      });
    }

    async function toggleDeskMode() {
      const enabled = !elements.pageDetail.classList.contains("desk-mode");
      elements.pageDetail.classList.toggle("desk-mode", enabled);
      elements.deskModeButton.setAttribute("aria-pressed", enabled ? "true" : "false");
      elements.deskModeFeedback.textContent = "";
      if (!enabled) {
        if (deskWakeLock) {
          try {
            await deskWakeLock.release();
          } catch (error) {
            console.error("Не удалось освободить блокировку экрана.", error);
          }
          deskWakeLock = null;
        }
        elements.deskModeFeedback.textContent = "Режим рабочего стола выключен.";
        return;
      }
      if (!navigator.wakeLock || typeof navigator.wakeLock.request !== "function") {
        elements.deskModeFeedback.textContent = "Увеличенный режим включён; браузер не поддерживает блокировку экрана.";
        return;
      }
      try {
        deskWakeLock = await navigator.wakeLock.request("screen");
        deskWakeLock.addEventListener("release", function () {
          deskWakeLock = null;
        }, { once: true });
        elements.deskModeFeedback.textContent = "Экран будет активен, пока открыт режим рабочего стола.";
      } catch (error) {
        console.error("Не удалось включить блокировку экрана.", error);
        elements.deskModeFeedback.textContent = "Увеличенный режим включён, но браузер не разрешил удерживать экран.";
      }
    }

    function exportBackup() {
      const data = JSON.stringify(db.getState(), null, 2);
      const blob = new Blob([data], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "kolorium-backup-" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      elements.backupFeedback.textContent = "Резервная копия скачана.";
    }

    function restoreBackupFile(file) {
      if (!file) return;
      elements.backupFeedback.textContent = "";
      const reader = new FileReader();
      reader.onerror = function () {
        elements.backupFeedback.textContent = "Не удалось прочитать файл резервной копии.";
      };
      reader.onload = function () {
        try {
          const backup = JSON.parse(String(reader.result));
          state = db.restoreBackup(backup);
          activeBrand = "All";
          currentBookId = null;
          currentPageNumber = null;
          elements.markerSearch.value = "";
          elements.filterInStock.checked = false;
          elements.backupFeedback.textContent = "Резервная копия восстановлена.";
          renderBooks();
          renderBrandFilters();
          renderMarkers();
          renderProfile();
          renderGallery();
          switchTab("books");
        } catch (error) {
          console.error("Не удалось восстановить резервную копию.", error);
          elements.backupFeedback.textContent = error.message || "Файл резервной копии некорректен.";
        } finally {
          elements.backupFile.value = "";
        }
      };
      reader.readAsText(file);
    }

    function escapeAttribute(value) {
      return String(value).replace(/[&"'<>]/g, function (character) {
        return { "&": "&amp;", '"': "&quot;", "'": "&#39;", "<": "&lt;", ">": "&gt;" }[character];
      });
    }

    function statusLabel(status) {
      if (status === "done") return "Готово";
      if (status === "in_progress") return "В процессе";
      return "Не начата";
    }

    async function sharePageCode() {
      const book = state.books.find(function (item) { return item.id === currentBookId; });
      if (!book || currentPageNumber === null) return;
      const page = (book.pages && book.pages[currentPageNumber]) || { colorCodes: [] };
      const code = encodePageCode({
        bookTitle: book.title,
        pageNumber: currentPageNumber,
        colorCodes: Array.isArray(page.colorCodes) ? page.colorCodes.map(function (item) {
          return { symbol: item.symbol, hex: item.hex };
        }) : []
      });
      try {
        await navigator.clipboard.writeText(code);
        elements.pageCodeFeedback.textContent = "Код страницы скопирован в буфер обмена";
      } catch (error) {
        console.error("Не удалось скопировать код страницы.", error);
        elements.pageCodeFeedback.textContent = "Не удалось скопировать код. Проверьте доступ к буферу обмена.";
      }
    }

    document.addEventListener("click", function (event) {
      const target = event.target.closest("button, [data-home]");
      if (!target) return;

      if (target.matches("[data-tab]")) {
        switchTab(target.dataset.tab);
      } else if (target.matches("[data-home]")) {
        event.preventDefault();
        switchTab("books");
      } else if (target.id === "btn-back") {
        if (elements.pageDetail.classList.contains("desk-mode")) toggleDeskMode();
        if (currentPageNumber !== null) {
          currentPageNumber = null;
          elements.pageDetail.hidden = true;
          elements.bookDetail.hidden = false;
          elements.headerSubtitle.textContent = "Страницы раскраски";
          const book = state.books.find(function (item) { return item.id === currentBookId; });
          if (book) renderBookDetail(book);
        } else {
          currentBookId = null;
          elements.bookDetail.hidden = true;
          elements.pageDetail.hidden = true;
          elements.booksList.hidden = false;
          elements.back.hidden = true;
          elements.booksHeading.hidden = false;
          elements.headerSubtitle.textContent = "Твоя творческая коллекция";
          renderBooks();
        }
      } else if (target.id === "btn-open-add-book") {
        openBookPicker();
      } else if (target.id === "btn-select-all-brand") {
        try {
          const count = db.setMarkersInStockByBrand(activeBrand);
          state = db.getState();
          elements.markerToolbarFeedback.textContent = count
            ? count + " маркеров добавлено в наличие."
            : "Все подходящие маркеры уже отмечены как имеющиеся.";
          renderMarkers();
          renderProfile();
        } catch (error) {
          console.error("Не удалось выбрать маркеры бренда.", error);
          elements.markerToolbarFeedback.textContent = "Не удалось обновить наличие: " + error.message;
        }
      } else if (target.id === "btn-open-add-marker") {
        elements.customMarkerBrand.innerHTML = "";
        state.brands.forEach(function (brand) {
          const option = document.createElement("option");
          option.value = brand;
          option.textContent = brand;
          elements.customMarkerBrand.appendChild(option);
        });
        if (activeBrand !== "All" && state.brands.indexOf(activeBrand) !== -1) {
          elements.customMarkerBrand.value = activeBrand;
        }
        elements.customMarkerFeedback.textContent = "";
        elements.addMarkerModal.hidden = false;
        elements.customMarkerCode.focus();
      } else if (target.id === "tab-catalog" || target.id === "tab-custom") {
        const catalogActive = target.id === "tab-catalog";
        document.getElementById("panel-catalog").hidden = !catalogActive;
        document.getElementById("panel-custom").hidden = catalogActive;
        document.getElementById("tab-catalog").classList.toggle("active", catalogActive);
        document.getElementById("tab-catalog").setAttribute("aria-selected", catalogActive ? "true" : "false");
        document.getElementById("tab-custom").classList.toggle("active", !catalogActive);
        document.getElementById("tab-custom").setAttribute("aria-selected", catalogActive ? "false" : "true");
        if (!catalogActive) elements.bookTitleInput.focus();
      } else if (target.hasAttribute("data-catalog-series")) {
        activeCatalogSeries = target.dataset.catalogSeries;
        renderCatalogFilters();
        renderCatalog();
      } else if (target.hasAttribute("data-catalog-book")) {
        try {
          const addedBook = db.addCatalogBook(target.dataset.catalogBook);
          state = db.getState();
          closeModal(elements.modal);
          renderBooks();
          openBookDetail(addedBook.id);
        } catch (error) {
          console.error("Не удалось добавить книгу из каталога.", error);
          elements.catalogFeedback.textContent = error.message;
          if (error instanceof RangeError && !db.hasProAccess() && state.books.length >= 2) {
            closeModal(elements.modal);
            elements.paywallModal.hidden = false;
          }
          renderCatalog();
        }
      } else if (target.id === "btn-open-add-work") {
        renderWorkBookOptions();
        elements.workFeedback.textContent = "";
        elements.addWorkModal.hidden = false;
        if (state.books.length) elements.workPage.focus();
      } else if (target.hasAttribute("data-modal-close")) {
        closeModal(target.closest(".modal-backdrop"));
      } else if (target.hasAttribute("data-open-book")) {
        openBookDetail(target.dataset.openBook);
      } else if (target.hasAttribute("data-symbol-chip")) {
        elements.symbolInput.value = target.dataset.symbolChip;
        elements.symbolInput.focus();
      } else if (target.id === "btn-open-add-symbol") {
        elements.addSymbolModal.hidden = false;
        elements.symbolInput.value = "";
        elements.symbolInput.focus();
      } else if (target.id === "btn-export-page-code") {
        elements.pageCodeFeedback.textContent = "";
        sharePageCode();
      } else if (target.id === "btn-import-page-code") {
        elements.importCodeInput.value = "";
        elements.importCodeFeedback.textContent = "";
        elements.importCodeModal.hidden = false;
        elements.importCodeInput.focus();
      } else if (target.id === "btn-open-scan-strip") {
        openScanStrip();
      } else if (target.id === "btn-sample-scan-row") {
        sampleScanRow();
      } else if (target.hasAttribute("data-remove-scan-sample")) {
        scanSamples.splice(Number(target.dataset.removeScanSample), 1);
        renderScanPreview();
      } else if (target.id === "btn-save-scan-swatches") {
        try {
          db.addPageSymbols(currentBookId, currentPageNumber, scanSamples);
          state = db.getState();
          scanSamples = [];
          renderScanPreview();
          elements.scanFeedback.textContent = "Цвета добавлены на страницу.";
          const book = state.books.find(function (item) { return item.id === currentBookId; });
          if (book) renderPageDetail(book);
        } catch (error) {
          console.error("Не удалось добавить цвета со сканера.", error);
          elements.scanFeedback.textContent = "Не удалось добавить цвета: " + error.message;
        }
      } else if (target.id === "btn-publish-page") {
        elements.publishFeedback.textContent = "";
        try {
          const result = db.publishPage(currentBookId, currentPageNumber);
          state = db.getState();
          elements.publishFeedback.textContent = "Страница опубликована! Прогресс: " +
            Math.min(result.publishedPagesCount, 5) + " / 5 до бесплатного Про" +
            (result.proGranted ? " · Про активен 30 дней" : "");
          renderProfile();
          const book = state.books.find(function (item) { return item.id === currentBookId; });
          if (book) renderPageDetail(book);
        } catch (error) {
          console.error("Не удалось опубликовать страницу.", error);
          elements.publishFeedback.textContent = error.message;
        }
      } else if (target.id === "btn-desk-mode") {
        toggleDeskMode();
      } else if (target.id === "btn-page-checklist") {
        renderChecklist();
        document.getElementById("modal-page-checklist").hidden = false;
      } else if (target.hasAttribute("data-pro-plan")) {
        selectedProPlan = target.dataset.proPlan;
        document.querySelectorAll("[data-pro-plan]").forEach(function (button) {
          button.classList.toggle("active", button.dataset.proPlan === selectedProPlan);
        });
      } else if (target.id === "btn-pro-purchase") {
        elements.purchaseFeedback.textContent = "Оплата Про-доступа пока недоступна. Используй промокод или опубликуй 5 страниц.";
      } else if (target.hasAttribute("data-delete-artwork")) {
        if (window.confirm("Удалить эту работу из галереи?")) {
          try {
            db.deleteArtwork(target.dataset.deleteArtwork);
            state = db.getState();
            renderGallery();
            renderProfile();
          } catch (error) {
            console.error("Не удалось удалить работу из галереи.", error);
            window.alert("Не удалось удалить работу. Попробуйте ещё раз.");
          }
        }
      } else if (target.id === "btn-seed-demo-codes") {
        db.seedPageDefaultCodes(currentBookId, currentPageNumber);
        state = db.getState();
        const book = state.books.find(function (item) { return item.id === currentBookId; });
        if (book) renderPageDetail(book);
      } else if (target.hasAttribute("data-swap-symbol")) {
        renderSwapMarkers(Number(target.dataset.swapSymbol));
      } else if (target.hasAttribute("data-swap-marker-id")) {
        db.setPageSymbolOverride(currentBookId, currentPageNumber, swapSymbolIndex, target.dataset.swapMarkerId);
        state = db.getState();
        elements.swapMarkerModal.hidden = true;
        const book = state.books.find(function (item) { return item.id === currentBookId; });
        if (book) renderPageDetail(book);
      } else if (target.hasAttribute("data-toggle-painted")) {
        db.togglePageSymbolPainted(currentBookId, currentPageNumber, Number(target.dataset.togglePainted));
        state = db.getState();
        const book = state.books.find(function (item) { return item.id === currentBookId; });
        if (book) renderPageDetail(book);
      } else if (target.hasAttribute("data-brand")) {
        activeBrand = target.dataset.brand;
        elements.markerToolbarFeedback.textContent = "";
        renderBrandFilters();
        renderMarkers();
      } else if (target.hasAttribute("data-page-number")) {
        openPageDetail(target.dataset.pageNumber);
      } else if (target.hasAttribute("data-marker-stock")) {
        db.toggleMarkerStock(target.dataset.markerStock);
        state = db.getState();
        renderMarkers();
        renderProfile();
      } else if (target.hasAttribute("data-marker-dry")) {
        db.toggleMarkerDry(target.dataset.markerDry);
        state = db.getState();
        renderMarkers();
        renderProfile();
      } else if (target.id === "btn-reset-db") {
        if (window.confirm("Сбросить коллекцию и вернуть демо-данные?")) {
          state = db.reset();
          activeBrand = "All";
          elements.markerSearch.value = "";
          elements.filterInStock.checked = false;
          elements.resetFeedback.textContent = "Демо-данные восстановлены.";
          renderBooks();
          renderBrandFilters();
          renderMarkers();
          renderProfile();
        }
      } else if (target.id === "btn-export-backup") {
        try {
          exportBackup();
        } catch (error) {
          console.error("Не удалось скачать резервную копию.", error);
          elements.backupFeedback.textContent = "Не удалось скачать резервную копию.";
        }
      } else if (target.id === "btn-import-backup") {
        elements.backupFeedback.textContent = "";
        elements.backupFile.click();
      }
    });

    document.addEventListener("input", function (event) {
      if (event.target === elements.markerSearch) renderMarkers();
      if (event.target === elements.catalogSearch) renderCatalog();
      if (event.target === elements.customMarkerColor) {
        elements.customMarkerHex.value = elements.customMarkerColor.value.toUpperCase();
      }
      if (event.target === elements.customMarkerHex && /^#[0-9a-f]{6}$/i.test(elements.customMarkerHex.value)) {
        elements.customMarkerColor.value = elements.customMarkerHex.value;
      }
    });

    document.addEventListener("change", function (event) {
      if (event.target === elements.filterInStock) renderMarkers();
      if (event.target === elements.workBook) updateWorkPageLimit();
      if (event.target === elements.scanFile) loadScanStrip(elements.scanFile.files[0]);
      if (event.target === elements.backupFile) restoreBackupFile(elements.backupFile.files[0]);
      if (event.target === elements.pageStatus && currentPageNumber !== null) {
        db.setPageStatus(currentBookId, currentPageNumber, elements.pageStatus.value);
        state = db.getState();
        const book = state.books.find(function (item) { return item.id === currentBookId; });
        if (book) {
          renderPageDetail(book);
          renderBookDetail(book);
        }
        renderBooks();
        renderProfile();
      }
      if (event.target === elements.symbolColor) elements.symbolHex.value = elements.symbolColor.value.toUpperCase();
    });

    document.addEventListener("input", function (event) {
      if (event.target === elements.symbolHex && /^#[0-9a-f]{6}$/i.test(elements.symbolHex.value)) {
        elements.symbolColor.value = elements.symbolHex.value;
      }
    });

    document.getElementById("form-add-book").addEventListener("submit", function (event) {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const addedBook = db.addBook(elements.bookTitleInput.value, Number(document.getElementById("book-pages").value));
      state = db.getState();
      form.reset();
      document.getElementById("book-pages").value = "100";
      closeModal(elements.modal);
      renderBooks();
      openBookDetail(addedBook.id);
    });

    elements.addMarkerForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!event.currentTarget.reportValidity()) return;
      try {
        db.addCustomMarker({
          brand: elements.customMarkerBrand.value,
          code: elements.customMarkerCode.value,
          name: elements.customMarkerName.value,
          hex: elements.customMarkerHex.value
        });
        state = db.getState();
        event.currentTarget.reset();
        elements.customMarkerColor.value = "#D9776C";
        elements.customMarkerHex.value = "#D9776C";
        closeModal(elements.addMarkerModal);
        renderBrandFilters();
        renderMarkers();
        renderProfile();
        elements.markerToolbarFeedback.textContent = "Свой маркер добавлен.";
      } catch (error) {
        console.error("Не удалось добавить собственный маркер.", error);
        elements.customMarkerFeedback.textContent = error.message;
      }
    });

    document.getElementById("form-pro-promo").addEventListener("submit", function (event) {
      event.preventDefault();
      const code = document.getElementById("pro-promo-code").value.trim().toUpperCase();
      if (code !== "KOLORIUMFAMILY") {
        elements.promoFeedback.textContent = "Промокод не распознан.";
        return;
      }
      try {
        state = db.activatePro(null);
        elements.promoFeedback.textContent = "Промокод принят! Колориум Про активирован.";
        renderProfile();
      } catch (error) {
        console.error("Не удалось активировать промокод.", error);
        elements.promoFeedback.textContent = "Не удалось активировать Про-доступ. Попробуйте ещё раз.";
      }
    });

    document.getElementById("form-add-symbol").addEventListener("submit", function (event) {
      event.preventDefault();
      if (!event.currentTarget.reportValidity()) return;
      db.addPageSymbol(currentBookId, currentPageNumber, elements.symbolInput.value, elements.symbolHex.value);
      state = db.getState();
      elements.addSymbolModal.hidden = true;
      const book = state.books.find(function (item) { return item.id === currentBookId; });
      if (book) renderPageDetail(book);
    });

    document.getElementById("form-add-work").addEventListener("submit", async function (event) {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      elements.workFeedback.textContent = "";
      try {
        const photoDataUrl = await compressWorkPhoto(elements.workPhoto.files[0]);
        db.addArtwork({
          bookId: elements.workBook.value,
          pageNumber: Number(elements.workPage.value),
          duration: document.getElementById("work-time").value,
          note: document.getElementById("work-note").value,
          photoDataUrl: photoDataUrl
        });
        state = db.getState();
        form.reset();
        closeModal(elements.addWorkModal);
        renderBooks();
        renderGallery();
        renderProfile();
        const activeBook = state.books.find(function (item) { return item.id === currentBookId; });
        if (activeBook && !elements.bookDetail.hidden) renderBookDetail(activeBook);
      } catch (error) {
        console.error("Не удалось добавить работу в галерею.", error);
        elements.workFeedback.textContent = "Не удалось сохранить работу: " + error.message;
      }
    });

    document.getElementById("form-import-page-code").addEventListener("submit", function (event) {
      event.preventDefault();
      if (!event.currentTarget.reportValidity()) return;
      elements.importCodeFeedback.textContent = "";
      try {
        const sharedCode = decodePageCode(elements.importCodeInput.value);
        if (!sharedCode || typeof sharedCode.bookTitle !== "string" ||
            (typeof sharedCode.pageNumber !== "string" && typeof sharedCode.pageNumber !== "number") ||
            !Array.isArray(sharedCode.colorCodes)) {
          throw new TypeError("Неверный формат кода страницы.");
        }
        db.importPageCodes(currentBookId, currentPageNumber, sharedCode.colorCodes);
        state = db.getState();
        closeModal(elements.importCodeModal);
        elements.pageCodeFeedback.textContent = "Коды страницы импортированы.";
        const book = state.books.find(function (item) { return item.id === currentBookId; });
        if (book) renderPageDetail(book);
      } catch (error) {
        console.error("Не удалось импортировать код страницы.", error);
        elements.importCodeFeedback.textContent = "Код не распознан. Проверьте, что скопирован код Колориума.";
      }
    });

    elements.scanCanvas.addEventListener("pointerdown", function (event) {
      if (!scanImage) return;
      scanPointerStart = scanCanvasPoint(event);
      scanLine = { start: scanPointerStart, end: scanPointerStart };
      if (elements.scanCanvas.setPointerCapture) elements.scanCanvas.setPointerCapture(event.pointerId);
      drawScanCanvas();
    });
    elements.scanCanvas.addEventListener("pointermove", function (event) {
      if (!scanPointerStart) return;
      scanLine = { start: scanPointerStart, end: { x: scanCanvasPoint(event).x, y: scanPointerStart.y } };
      drawScanCanvas();
    });
    elements.scanCanvas.addEventListener("pointerup", function (event) {
      if (!scanPointerStart) return;
      const pointer = scanCanvasPoint(event);
      const end = { x: pointer.x, y: scanPointerStart.y };
      const start = scanPointerStart;
      scanPointerStart = null;
      scanLine = { start: start, end: end };
      drawScanCanvas();
      if (Math.hypot(end.x - start.x, end.y - start.y) < 8) {
        try {
          scanSamples.push({ symbol: nextScanSymbol(scanSamples.length), hex: sampleScanColor(end) });
          elements.scanFeedback.textContent = "Цвет добавлен в предпросмотр.";
          renderScanPreview();
        } catch (error) {
          console.error("Не удалось считать цвет с фотографии.", error);
          elements.scanFeedback.textContent = error.message;
        }
      } else {
        elements.scanFeedback.textContent = "Линия установлена. Нажми «Сэмплировать ряд».";
      }
    });
    elements.scanCanvas.addEventListener("pointercancel", function () {
      scanPointerStart = null;
      drawScanCanvas();
    });

    document.querySelectorAll(".modal-backdrop").forEach(function (modal) {
      modal.addEventListener("click", function (event) {
        if (event.target === modal) closeModal(modal);
      });
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        document.querySelectorAll(".modal-backdrop:not([hidden])").forEach(function (modal) { closeModal(modal); });
      }
    });

    renderBooks();
    renderBrandFilters();
    renderMarkers();
    renderProfile();
    renderGallery();
    switchTab(activeTab);
    if (window.location.protocol.startsWith("http") && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(function (error) {
        console.error("Не удалось зарегистрировать офлайн-режим Колориум.", error);
      });
    }
  });
})();
