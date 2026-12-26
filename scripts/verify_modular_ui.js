const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(ROOT, "www", "index.html"), "utf8");
const privacyHtml = fs.readFileSync(path.join(ROOT, "www", "privacy.html"), "utf8");
const termsHtml = fs.readFileSync(path.join(ROOT, "www", "terms.html"), "utf8");
const i18nJs = fs.readFileSync(path.join(ROOT, "www", "i18n.js"), "utf8");
const dbJs = fs.readFileSync(path.join(ROOT, "www", "db.js"), "utf8");
const cloudJs = fs.readFileSync(path.join(ROOT, "www", "cloud.js"), "utf8");
const uiCoreJs = fs.readFileSync(path.join(ROOT, "www", "js", "ui-core.js"), "utf8");
const uiBooksJs = fs.readFileSync(path.join(ROOT, "www", "js", "ui-books.js"), "utf8");
const uiKitsJs = fs.readFileSync(path.join(ROOT, "www", "js", "ui-kits.js"), "utf8");
const uiPickerJs = fs.readFileSync(path.join(ROOT, "www", "js", "ui-picker.js"), "utf8");
const css = fs.readFileSync(path.join(ROOT, "www", "style.css"), "utf8");
const swJs = fs.readFileSync(path.join(ROOT, "www", "sw.js"), "utf8");

let errors = [];
let consoleLogs = [];
let dom;
let initialLanguage;
let startupAuthCalls = [];
let originalStartupAuthMethods = null;

const domOptions = {
  url: "http://localhost/kolorium/",
  pretendToBeVisual: true,
  runScripts: "dangerously",
};

before();

function before() {
  dom = new JSDOM(html, domOptions);
  const window = dom.window;
  const document = window.document;

  const origError = window.console.error.bind(window.console);
  window.console.error = function (...args) {
    errors.push(args.join(" "));
    origError(...args);
  };
  window.addEventListener("error", function (event) {
    errors.push("Uncaught exception: " + (event.message || event.error || "unknown error"));
  });
  window.addEventListener("unhandledrejection", function (event) {
    errors.push("Unhandled rejection: " + event.reason);
  });
  const origLog = window.console.log.bind(window.console);
  window.console.log = function (...args) {
    consoleLogs.push(args.join(" "));
    origLog(...args);
  };

  injectScript(window, i18nJs, "i18n.js");
  initialLanguage = window.KoloriumI18n.currentLang;
  injectScript(window, dbJs, "db.js");
  injectScript(window, cloudJs, "cloud.js");
  originalStartupAuthMethods = {
    completeOAuthCallback: window.KoloriumCloud.completeOAuthCallback,
    getExistingAuthUser: window.KoloriumCloud.getExistingAuthUser,
  };
  window.KoloriumCloud.completeOAuthCallback = function () {
    startupAuthCalls.push("completeOAuthCallback");
    return Promise.resolve(null);
  };
  window.KoloriumCloud.getExistingAuthUser = function () {
    startupAuthCalls.push("getExistingAuthUser");
    return Promise.resolve(null);
  };
  injectScript(window, uiCoreJs, "ui-core.js");
  injectScript(window, uiBooksJs, "ui-books.js");
  injectScript(window, uiKitsJs, "ui-kits.js");
  injectScript(window, uiPickerJs, "ui-picker.js");
  document.dispatchEvent(new window.Event("DOMContentLoaded", { bubbles: true }));

  setTimeout(function () {
    runTests().catch(function (error) {
      console.error("Verification failed unexpectedly:", error);
      process.exit(1);
    });
  }, 3000);
}

function injectScript(window, code, name) {
  const script = window.document.createElement("script");
  script.textContent = code;
  window.document.head.appendChild(script);
}

async function runTests() {
  const window = dom.window;
  const document = window.document;
  const db = window.KoloriumDB;
  const core = window.uiCore;
  const results = [];

  function assert(name, condition, detail = "") {
    results.push({ name, pass: !!condition, detail });
    if (!condition) console.log("FAIL: " + name + (detail ? " - " + detail : ""));
  }

  // 1. No uncaught JS errors during init
  assert("No uncaught JS errors during init", errors.length === 0, errors.slice(0, 5).join(" | "));
  assert("Fresh launch defaults to Russian", initialLanguage === "ru", initialLanguage);
  assert("Fresh launch does not mark a manual language choice",
    window.localStorage.getItem("KOLORIUM_LANG_SELECTED") === null);
  assert("Service worker cache uses the v45 asset key",
    /const CACHE_NAME = "kolorium-static-v45"/.test(swJs));
  const pagePalettes = window.OPEN_PAGE_PALETTES || {};
  let repairedPalettePageCount = 0;
  let repairedPalettesAreSequential = Object.keys(pagePalettes).length > 0;
  let repairedBooksHaveEnoughPages = true;
  Object.keys(pagePalettes).forEach(function (bookId) {
    const pages = pagePalettes[bookId];
    const pageNumbers = Object.keys(pages);
    const book = db.BOOK_CATALOG.find(function (item) { return item.id === bookId; });
    if (!book || Number(book.totalPages) < pageNumbers.length) repairedBooksHaveEnoughPages = false;
    pageNumbers.forEach(function (pageNumber, index) {
      const swatches = pages[pageNumber];
      repairedPalettePageCount++;
      if (pageNumber !== String(index + 1) || !Array.isArray(swatches) ||
          swatches.filter(function (item) { return String(item.symbol) === "1"; }).length > 1) {
        repairedPalettesAreSequential = false;
      }
    });
  });
  assert("Every palette book is split into sequential pages without duplicate 1 symbols",
    repairedPalettesAreSequential && repairedPalettePageCount === 491);
  assert("Catalog page totals include every repaired palette page", repairedBooksHaveEnoughPages);
  assert("Picker crosshair has a 36px open-center design with 1.5px strokes",
    !!document.getElementById("picker-crosshair") &&
    /#picker-crosshair\s*\{[^}]*width:\s*36px;[^}]*height:\s*36px/s.test(css) &&
    /#picker-crosshair::before\s*\{[^}]*height:\s*1\.5px/s.test(css) &&
    /#picker-crosshair::after\s*\{[^}]*width:\s*1\.5px/s.test(css));
  assert("Legal pages are standalone Russian documents with return links",
    /lang="ru"/.test(privacyHtml) && /lang="ru"/.test(termsHtml) &&
    /← Вернуться в приложение/.test(privacyHtml) && /← Вернуться в приложение/.test(termsHtml));
  assert("Auth and Profile expose both legal links",
    /auth-legal-notice[\s\S]*?href="\.\/terms\.html"[\s\S]*?href="\.\/privacy\.html"/.test(html) &&
    /profile-legal-links[\s\S]*?href="\.\/privacy\.html"[\s\S]*?href="\.\/terms\.html"/.test(html));
  assert("Startup checks OAuth callback and restores an existing cloud session in background",
    startupAuthCalls.indexOf("completeOAuthCallback") !== -1 &&
    startupAuthCalls.indexOf("getExistingAuthUser") !== -1,
    startupAuthCalls.join(", "));
  window.KoloriumCloud.completeOAuthCallback = originalStartupAuthMethods.completeOAuthCallback;
  window.KoloriumCloud.getExistingAuthUser = originalStartupAuthMethods.getExistingAuthUser;

  // 2. First-launch onboarding and replay
  const onboarding = document.getElementById("modal-app-onboarding");
  assert("First launch opens onboarding welcome step",
    onboarding && !onboarding.hidden && !document.querySelector('#modal-app-onboarding [data-tour-step="0"]').hidden);
  const authorInput = document.getElementById("app-onboarding-author-name");
  authorInput.value = "Тестовый автор";
  document.getElementById("btn-app-onboarding-offline").click();
  assert("Offline welcome choice starts slide 1",
    !document.querySelector('#modal-app-onboarding [data-tour-step="1"]').hidden);
  const tourTitles = [
    "Моё — Книги и Наборы",
    "Выкраски и Вишлист 🛒",
    "Пипетка по фото",
    "Галерея и Творческий ритм"
  ];
  tourTitles.forEach(function (title, index) {
    const slide = document.querySelector('#modal-app-onboarding [data-tour-step="' + (index + 1) + '"]');
    assert("Onboarding slide " + (index + 1) + " has title and content",
      slide && slide.textContent.indexOf(title) !== -1 && slide.textContent.trim().length > title.length);
    if (index < tourTitles.length - 1) document.getElementById("btn-app-onboarding-next").click();
  });
  assert("Tour navigation exposes back and skip controls",
    !document.getElementById("btn-app-onboarding-back").hidden &&
    !document.getElementById("btn-app-onboarding-skip").hidden);
  document.getElementById("btn-app-onboarding-back").click();
  assert("Tour back button returns to slide 3",
    !document.querySelector('#modal-app-onboarding [data-tour-step="3"]').hidden);
  document.getElementById("btn-app-onboarding-next").click();
  assert("Tour final slide offers Начать творить",
    !document.getElementById("btn-app-onboarding-start").hidden);
  document.getElementById("btn-app-onboarding-start").click();
  assert("Finishing tour persists onboarding completion",
    onboarding.hidden && window.localStorage.getItem("kolorium_onboarding_done") === "1");
  assert("Onboarding author name is saved", db.getState().authorName === "Тестовый автор");
  const pickerCrosshair = document.getElementById("picker-crosshair");
  pickerCrosshair.hidden = false;
  pickerCrosshair.style.display = "block";
  document.querySelector('#bottom-nav .nav-button[data-tab="profile"]').click();
  assert("Switching to Profile hides the picker crosshair",
    pickerCrosshair.hidden && pickerCrosshair.style.display === "none");
  const replayButton = document.getElementById("btn-replay-app-tour");
  assert("Profile offers tour replay", !!replayButton);
  if (replayButton) replayButton.click();
  assert("Replay opens the welcome step", onboarding && !onboarding.hidden &&
    !document.querySelector('#modal-app-onboarding [data-tour-step="0"]').hidden);
  document.getElementById("btn-app-onboarding-cloud").click();
  assert("Cloud choice opens sign-in and repeats the connectivity note",
    onboarding.hidden && !document.getElementById("auth-welcome-screen").hidden &&
    document.getElementById("auth-feedback").textContent.indexOf("стабильное подключение") !== -1);
  document.getElementById("btn-auth-guest").click();
  assert("Guest continuation returns to the tour",
    !onboarding.hidden && !document.querySelector('#modal-app-onboarding [data-tour-step="1"]').hidden);
  const originalSendEmailMagicLink = window.KoloriumCloud.sendEmailMagicLink;
  let emailMagicLinkSentTo = null;
  window.KoloriumCloud.sendEmailMagicLink = function (email) {
    emailMagicLinkSentTo = email;
    return Promise.resolve();
  };
  document.getElementById("auth-email").value = "tester@example.com";
  document.getElementById("auth-email-form").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(function (resolve) { setTimeout(resolve, 0); });
  assert("Email sign-in submits the address through sendEmailMagicLink and shows feedback",
    emailMagicLinkSentTo === "tester@example.com" &&
    document.getElementById("auth-feedback").textContent.indexOf("ссылку для входа") !== -1);
  document.getElementById("btn-auth-google").click();
  assert("Google sign-in clearly offers Email or Guest mode",
    document.getElementById("auth-feedback").textContent.indexOf("электронную почту") !== -1 &&
    document.getElementById("auth-feedback").textContent.indexOf("гость") !== -1);
  document.getElementById("btn-auth-yandex").click();
  assert("Yandex sign-in clearly offers Email or Guest mode",
    document.getElementById("auth-feedback").textContent.indexOf("электронную почту") !== -1 &&
    document.getElementById("auth-feedback").textContent.indexOf("гость") !== -1);
  window.KoloriumCloud.sendEmailMagicLink = originalSendEmailMagicLink;
  document.getElementById("btn-app-onboarding-skip").click();
  assert("Skip closes replay and preserves completion",
    onboarding.hidden && window.localStorage.getItem("kolorium_onboarding_done") === "1");
  document.querySelector('#bottom-nav .nav-button[data-tab="my"]').click();

  // 2. Theme color meta tag
  const themeColor = document.querySelector('meta[name="theme-color"]');
  assert("theme-color meta = #2B2623", themeColor && themeColor.getAttribute("content") === "#2B2623", themeColor ? themeColor.getAttribute("content") : "missing");

  // 3. Four bottom nav tabs present
  const navButtons = document.querySelectorAll("#bottom-nav .nav-button");
  const tabData = Array.from(navButtons).map(function (b) { return b.dataset.tab; });
  assert("4 bottom nav tabs present", navButtons.length === 4, "found " + navButtons.length);
  assert("Моё tab present", tabData.indexOf("my") !== -1);
  assert("Пипетка tab present", tabData.indexOf("picker") !== -1);
  assert("Галерея tab present", tabData.indexOf("gallery") !== -1);
  assert("Профиль tab present", tabData.indexOf("profile") !== -1);

  // 4. No .fab / #fab-add button exists
  const fab = document.querySelector(".fab, #fab-add, #btn-fab-marker-catalog");
  assert("No .fab / #fab-add button in DOM", !fab);

  // 5. Segmented pill visible inside Моё tab
  const segmented = document.getElementById("segmented-pill");
  assert("Segmented pill present", !!segmented);
  const pills = document.querySelectorAll("#segmented-pill .segment-pill");
  assert("Segmented pill has 2 tabs", pills.length === 2, "found " + pills.length);
  const pillTabs = Array.from(pills).map(function (p) { return p.dataset.tab; });
  assert("Книги pill present", pillTabs.indexOf("books") !== -1);
  assert("Наборы pill present", pillTabs.indexOf("kits") !== -1);

  // 6. View sections present
  assert("view-my-books present", !!document.getElementById("view-my-books"));
  assert("view-my-kits present", !!document.getElementById("view-my-kits"));
  assert("view-picker present", !!document.getElementById("view-picker"));
  assert("view-gallery present", !!document.getElementById("view-gallery"));
  assert("view-profile present", !!document.getElementById("view-profile"));

  // 7. Default active tab = Моё (view-my-books visible)
  const activeView = document.querySelector("#view-container .view-section:not([hidden])");
  assert("Default view is my-books", activeView && activeView.id === "view-my-books");

  // 8. Bottom nav active state
  const myBtn = document.querySelector('#bottom-nav .nav-button[data-tab="my"]');
  assert("Моё tab active by default", myBtn && myBtn.classList.contains("active"));

  // 9. Segmented pill active = Книги
  const booksPill = document.querySelector('#segmented-pill .segment-pill[data-tab="books"]');
  assert("Книги pill active by default", booksPill && booksPill.classList.contains("active"));

  // 10. Click Наборы pill -> view-my-kits visible
  const kitsPill = document.querySelector('#segmented-pill .segment-pill[data-tab="kits"]');
  if (kitsPill) {
    kitsPill.click();
    assert("Клик Наборы -> view-my-kits visible", !document.getElementById("view-my-kits").hidden);
    booksPill.click();
  } else {
    assert("Клик Наборы -> view-my-kits visible", false, "pill not found");
  }

  // 11. Click Пипетка bottom tab -> view-picker visible
  const pickerBtn = document.querySelector('#bottom-nav .nav-button[data-tab="picker"]');
  if (pickerBtn) {
    pickerBtn.click();
    assert("Пипетка tab -> view-picker visible", !document.getElementById("view-picker").hidden);
    myBtn.click();
  } else {
    assert("Пипетка tab -> view-picker visible", false, "button not found");
  }

  // 12. Click Галерея bottom tab -> view-gallery visible
  const galleryBtn = document.querySelector('#bottom-nav .nav-button[data-tab="gallery"]');
  if (galleryBtn) {
    galleryBtn.click();
    assert("Галерея tab -> view-gallery visible", !document.getElementById("view-gallery").hidden);
    assert("An empty personal gallery shows one honest empty state and no fake artworks",
      !document.getElementById("gallery-empty").hidden &&
      document.querySelectorAll("#gallery-grid .gallery-card").length === 0 &&
      document.getElementById("gallery-empty").textContent.indexOf("+ Выложить работу") !== -1 &&
      !document.querySelector("#view-gallery [data-showcase-artwork]"));
    myBtn.click();
  } else {
    assert("Галерея tab -> view-gallery visible", false, "button not found");
  }

  // 13. Click Профиль bottom tab -> view-profile visible
  const profileBtn = document.querySelector('#bottom-nav .nav-button[data-tab="profile"]');
  if (profileBtn) {
    profileBtn.click();
    assert("Профиль tab -> view-profile visible", !document.getElementById("view-profile").hidden);
    const englishLanguageButton = document.querySelector('#profile-language-switcher [data-language="en"]');
    assert("Profile language selector is rendered", !!englishLanguageButton);
    if (englishLanguageButton) {
      englishLanguageButton.click();
      assert("Profile language selector changes app language", window.KoloriumI18n.currentLang === "en");
      assert("Profile language choice is persisted",
        window.localStorage.getItem("KOLORIUM_LANG_SELECTED") === "true");
      const russianLanguageButton = document.querySelector('#profile-language-switcher [data-language="ru"]');
      if (russianLanguageButton) russianLanguageButton.click();
    }
    myBtn.click();
  } else {
    assert("Профиль tab -> view-profile visible", false, "button not found");
  }

  // 14. + Добавить том (#btn-add-book) opens Add Book sheet
  const addBookBtn = document.getElementById("btn-add-book");
  if (addBookBtn) {
    addBookBtn.click();
    const sheet = document.getElementById("bottom-sheet-add-book");
    assert("+ Добавить том -> Add Book sheet opens (hidden=false)", !sheet.hidden, sheet ? "hidden=" + sheet.hidden : "no sheet");
    if (sheet && !sheet.hidden) {
      const style = window.getComputedStyle(sheet);
      assert("Add Book sheet display:flex when open", style.display === "flex" || style.display === "block", style.display);
      assert("Add Book sheet pointer-events auto", style.pointerEvents === "auto", style.pointerEvents);
      const handle = sheet.querySelector(".bottom-sheet-handle");
      handle.setPointerCapture = function () {};
      function dispatchPointer(type, pointerId, clientY) {
        const event = new window.Event(type, { bubbles: true });
        Object.defineProperties(event, {
          pointerId: { value: pointerId },
          pointerType: { value: "touch" },
          button: { value: 0 },
          clientY: { value: clientY }
        });
        handle.dispatchEvent(event);
      }
      dispatchPointer("pointerdown", 1, 100);
      dispatchPointer("pointerup", 1, 160);
      assert("Exactly 60px swipe keeps Add Book sheet open", !sheet.hidden);
      dispatchPointer("pointerdown", 2, 100);
      dispatchPointer("pointerup", 2, 161);
      assert("Swipe over 60px closes Add Book sheet", sheet.hidden);
    }
    if (sheet) sheet.hidden = true;
  } else {
    assert("+ Добавить том button found (#btn-add-book)", false, "not found");
  }

  // 15. Book category and author/publisher catalog filters
  if (addBookBtn) addBookBtn.click();
  const categoryRow = document.getElementById("add-book-category-pills");
  const artistRow = document.getElementById("add-book-artist-pills");
  const expectedCategories = [
    "Все", "По номерам", "Disney и Pixar", "Аниме и манга", "Фэнтези и мистика",
    "Уютные миры", "Животные и котики", "Цветы и природа", "Мандалы и узоры",
    "Люди и портреты", "Тату и черепа", "Кино и комиксы"
  ];
  assert("Book catalog exposes exactly 12 requested category filters",
    categoryRow && categoryRow.querySelectorAll(".series-pill").length === expectedCategories.length);
  const featuredBook = db.BOOK_CATALOG[0];
  assert("The 2025 Hachette Disney release is first and featured in the catalog",
    featuredBook && featuredBook.titleRu ===
      "Coloriages mystères Disney - Héros & Méchants, la battle" &&
      featuredBook.author === "Hachette Heroes" && featuredBook.publisher === "Hachette Heroes" &&
      featuredBook.totalPages === 100 && featuredBook.category === "По номерам" &&
      featuredBook.isbn === "9782017285991" &&
      db.BOOK_CATALOG.slice(0, 50).indexOf(featuredBook) !== -1);
  assert("Legacy Краски-книги filter is absent",
    categoryRow && !Array.from(categoryRow.querySelectorAll(".series-pill")).some(function (pill) {
      return pill.textContent.indexOf("Краски-книги") !== -1;
    }));
  expectedCategories.forEach(function (category) {
    const pill = Array.from(categoryRow.querySelectorAll(".series-pill"))
      .find(function (item) { return item.textContent === category; });
    if (pill) pill.click();
    const matches = document.querySelectorAll("#add-book-cover-grid .book-catalog-card");
    const matchCount = pill ? Number(pill.dataset.matchCount) : 0;
    assert("Category filter works: " + category,
      !!pill && (matchCount === 0
        ? !!document.querySelector("#add-book-cover-grid .empty-list")
        : matches.length > 0 && Array.from(matches).every(function (card) {
          return category === "Все" || card.dataset.category === category;
        })));
  });
  const matchingArtists = [
    "Hachette Heroes", "Johanna Basford", "Kerby Rosanes", "Coco Wyo", "Hannah Karlzon",
    "Maria Trolle", "Jade Summer", "Creative Haven", "Millie Marotta", "Southern Lotus", "Bobbie Goods"
  ].filter(function (artist) {
    return db.BOOK_CATALOG.some(function (book) {
      return Object.keys(book).some(function (key) {
        return typeof book[key] === "string" && book[key].toLowerCase().indexOf(artist.toLowerCase()) !== -1;
      });
    });
  });
  const displayedArtists = Array.from(artistRow.querySelectorAll(".series-pill")).map(function (pill) {
    return pill.textContent;
  });
  assert("Artist row always starts with Все авторы", displayedArtists[0] === "Все авторы");
  assert("Artist row shows only requested artists with matching books",
    JSON.stringify(displayedArtists.slice(1)) === JSON.stringify(matchingArtists));
  const allCategoriesPill = Array.from(categoryRow.querySelectorAll(".series-pill"))
    .find(function (pill) { return pill.textContent === "Все"; });
  if (allCategoriesPill) allCategoriesPill.click();
  const testArtist = matchingArtists[0];
  const artistPill = Array.from(artistRow.querySelectorAll(".series-pill"))
    .find(function (pill) { return pill.textContent === testArtist; });
  if (artistPill) artistPill.click();
  const artistCards = Array.from(document.querySelectorAll("#add-book-cover-grid .book-catalog-card"));
  assert("Selecting an available artist filters catalog cards",
    !!artistPill && artistCards.length > 0 && artistCards.every(function (card) {
      return card.dataset.artist === testArtist;
    }));
  const allArtistsPill = Array.from(artistRow.querySelectorAll(".series-pill"))
    .find(function (pill) { return pill.textContent === "Все авторы"; });
  if (allArtistsPill) allArtistsPill.click();
  const searchInput = document.getElementById("add-book-search");
  ["heros", "дисней", "герои и злодеи"].forEach(function (query) {
    searchInput.value = query;
    searchInput.dispatchEvent(new window.Event("input", { bubbles: true }));
    const matchingCard = Array.from(document.querySelectorAll("#add-book-cover-grid .book-catalog-card"))
      .find(function (card) {
        return card.textContent.indexOf("Coloriages mystères Disney - Héros & Méchants, la battle") !== -1;
      });
    assert("Smart book search finds the Hachette Disney release for " + query, !!matchingCard);
  });
  db.BOOK_CATALOG.push({
    id: "qa-volume-cover",
    titleRu: "QA Cover Series Tome 10",
    titleIntl: "QA Cover Series Tome 10",
    totalPages: 48,
    coverUrl: "https://example.test/cover.jpg"
  });
  searchInput.value = "QA Cover Series";
  searchInput.dispatchEvent(new window.Event("input", { bubbles: true }));
  const volumeCover = document.querySelector("#add-book-cover-grid .book-catalog-card .book-cover-thumb");
  const coverImage = volumeCover && volumeCover.querySelector(".book-cover-img");
  assert("A real cover image hides the fallback volume badge",
    !!coverImage && !!volumeCover.querySelector(".book-cover-volume-badge") &&
    volumeCover.querySelector(".book-cover-volume-badge").textContent === "ТОМ 10" &&
    /\.book-cover-box\.has-image \.book-cover-volume-badge\s*\{\s*display:\s*none;/s.test(css) &&
    /\.book-cover-thumb \.book-cover-img\s*\{[^}]*object-fit:\s*cover/s.test(css));
  if (coverImage) coverImage.dispatchEvent(new window.Event("error"));
  assert("A failed cover image falls back to the illustrated publisher cover",
    volumeCover && !volumeCover.querySelector(".book-cover-img") &&
    !volumeCover.querySelector(".book-cover-box").classList.contains("has-image"));
  db.BOOK_CATALOG.pop();
  searchInput.value = "no-such-coloring-book";
  searchInput.dispatchEvent(new window.Event("input", { bubbles: true }));
  const emptySearchAction = document.querySelector("#add-book-cover-grid .book-catalog-custom-empty");
  if (emptySearchAction) emptySearchAction.click();
  assert("The empty search state offers manual book creation",
    !!emptySearchAction && !document.getElementById("modal-add-book").hidden &&
    document.getElementById("btn-add-book-custom").textContent.indexOf("+ Добавить свою раскраску вручную") !== -1);
  document.getElementById("book-title").value = "QA manual coloring book";
  document.getElementById("book-author").value = "QA Artist";
  document.getElementById("book-pages").value = "37";
  document.getElementById("form-add-book").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(function (resolve) { setTimeout(resolve, 0); });
  const customBook = db.getState().books.find(function (book) { return book.title === "QA manual coloring book"; });
  assert("Manual book creation saves its page count and optional author/series",
    customBook && customBook.totalPages === 37 && customBook.author === "QA Artist" &&
    customBook.series === "QA Artist" &&
    Array.from(document.querySelectorAll("#books-list .book-title")).some(function (title) {
      return title.textContent === "QA manual coloring book";
    }) &&
    document.getElementById("book-custom-cover").accept === "image/*");
  if (customBook) {
    const customBookIndex = db.getState().books.indexOf(customBook);
    if (customBookIndex !== -1) {
      db.getState().books.splice(customBookIndex, 1);
      db.saveState();
      window.uiBooksRefresh();
    }
  }
  searchInput.value = "";
  searchInput.dispatchEvent(new window.Event("input", { bubbles: true }));
  const firstCatalogAdd = document.querySelector("#add-book-cover-grid .book-catalog-add:not([disabled])");
  if (firstCatalogAdd) firstCatalogAdd.click();
  assert("Clicking Добавить adds a catalog book to the shelf",
    firstCatalogAdd && db.getState().books.length === 1);
  assert("Adding a catalog book updates the live Книги counter",
    document.getElementById("books-count").textContent === "Книги (1)");
  assert("Adding the featured Hachette release preserves its catalog metadata",
    db.getState().books[0].author === "Hachette Heroes" &&
    db.getState().books[0].publisher === "Hachette Heroes" &&
    db.getState().books[0].isbn === "9782017285991");
  const catalogSheet = document.getElementById("bottom-sheet-add-book");
  if (catalogSheet) catalogSheet.hidden = true;

  // 15. + Новый набор (#btn-add-kit / [data-action="open-add-kit"]) opens Brand catalog sheet
  const addKitBtn = document.getElementById("btn-add-kit") || document.querySelector('[data-action="open-add-kit"]');
  if (addKitBtn) {
    addKitBtn.click();
    const sheet = document.getElementById("bottom-sheet-brand-catalog");
    assert("+ Новый набор -> Brand catalog sheet opens (hidden=false)", !sheet.hidden, sheet ? "hidden=" + sheet.hidden : "no sheet");
    if (sheet && !sheet.hidden) {
      const style = window.getComputedStyle(sheet);
      assert("Brand catalog sheet display:flex when open", style.display === "flex" || style.display === "block", style.display);
      assert("Brand catalog sheet pointer-events auto", style.pointerEvents === "auto", style.pointerEvents);
    }
    const brandState = db.getState();
    brandState.brands.push("Zero-shade QA brand");
    window.renderBrandCatalog();
    const brandCards = Array.from(document.querySelectorAll("#brand-rainbow-grid .brand-rainbow-card"));
    assert("Brand catalog hides brands with zero shades",
      !brandCards.some(function (card) { return card.textContent.indexOf("Zero-shade QA brand") !== -1; }));
    assert("Brand catalog cards all have positive shade counts",
      brandCards.every(function (card) {
        const count = Number((card.querySelector(".brand-rainbow-name span").textContent.match(/\d+/) || [0])[0]);
        return count > 0;
      }));
    brandState.brands.pop();
    window.renderBrandCatalog();
    const guangNaCard = Array.from(document.querySelectorAll("#brand-rainbow-grid .brand-rainbow-card"))
      .find(function (card) { return card.textContent.indexOf("GuangNa") !== -1; });
    if (guangNaCard) guangNaCard.click();
    const boxes = document.querySelectorAll("#kit-boxes-grid .kit-box");
    assert("Selecting GuangNa opens its kit presets", !!guangNaCard && boxes.length > 0 &&
      !document.getElementById("bottom-sheet-kit-boxes").hidden);
    if (boxes[0]) boxes[0].click();
    const addKitSheet = document.getElementById("bottom-sheet-add-kit");
    const sizePill = document.querySelector("#kit-pack-sizes .kit-size-pill");
    assert("Selecting a preset opens the kit form with a valid brand and size",
      addKitSheet && !addKitSheet.hidden && document.getElementById("kit-brand-select").value === "GuangNa" &&
      !!sizePill);
    if (sizePill) sizePill.click();
    const addKitForm = document.getElementById("form-add-kit");
    addKitForm.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
    assert("Submitting the kit form saves a GuangNa kit",
      db.getState().kits.some(function (kit) { return kit.brand === "GuangNa"; }));
    const ownedKitCard = document.querySelector("#owned-kits-grid .owned-kit-card");
    assert("The saved kit appears in the user's kit list", !!ownedKitCard);
    if (ownedKitCard) ownedKitCard.querySelector("[data-action='open']").click();
    const kitSwatches = document.querySelectorAll("#kit-detail-swatch-grid .kit-swatch-cell");
    const savedKit = db.getState().kits.find(function (kit) { return kit.brand === "GuangNa"; });
    const expectedKitTitle = savedKit && savedKit.title === savedKit.brand + " " + savedKit.size
      ? savedKit.brand + " · " + savedKit.size + " оттенков"
      : savedKit && savedKit.title + " (" + savedKit.size + " оттенков)";
    assert("Kit Detail opens with a 3-column swatch grid",
      !document.getElementById("bottom-sheet-kit-detail").hidden && kitSwatches.length > 0 &&
      /\.kit-detail-swatch-grid\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/s.test(css));
    assert("Kit swatch cells are positioned and clipped to prevent overflow",
      /\.kit-swatch-cell\s*\{[^}]*position:\s*relative[^}]*overflow:\s*hidden/s.test(css));
    assert("Kit Detail title avoids repeating the brand and size",
      savedKit && document.getElementById("kit-detail-title").textContent === expectedKitTitle,
      document.getElementById("kit-detail-title").textContent);
    const firstKitCell = kitSwatches[0];
    const firstMarker = savedKit && db.getState().markers.find(function (marker) {
      return marker.brand === savedKit.brand && String(marker.id || "").indexOf("marker-custom-") !== 0;
    });
    const markerCap = firstKitCell && firstKitCell.querySelector(".kit-swatch-cap");
    const markerCode = firstKitCell && firstKitCell.querySelector(".kit-swatch-code");
    const markerName = firstKitCell && firstKitCell.querySelector(".kit-swatch-name");
    assert("Marker cap displays a centered code with contrast text and an inset edit control",
      markerCap && markerCode && firstMarker && markerCode.textContent === firstMarker.code &&
      ["rgb(255, 255, 255)", "rgb(31, 29, 27)"].indexOf(window.getComputedStyle(markerCode).color) !== -1 &&
      firstKitCell.querySelector(".kit-swatch-cap .kit-swatch-edit") &&
      /\.kit-swatch-cap\s*\{[^}]*height:\s*54px/s.test(css));
    assert("Marker shade names do not repeat a leading code prefix",
      markerName && firstMarker && !(markerName.textContent.indexOf(firstMarker.code + " ") === 0));
    const dryButton = document.querySelector("#kit-detail-swatch-grid .kit-swatch-dry-button");
    if (dryButton) dryButton.click();
    assert("Marking a swatch Засох updates the live wishlist count",
      dryButton && db.getState().markers.some(function (marker) { return marker.isDry; }) &&
      dryButton.textContent === "Засох 🛒" &&
      document.getElementById("wishlist-count").textContent.indexOf("1 маркеров") !== -1);
    document.getElementById("bottom-sheet-kit-detail").hidden = true;
    if (sheet) sheet.hidden = true;

    kitsPill.click();
    const openMarkerButton = document.getElementById("btn-open-add-marker");
    openMarkerButton.click();
    const markerBrandSelect = document.getElementById("custom-marker-brand");
    assert("Добавить маркер opens with over 25 alphabetized brand options",
      !document.getElementById("modal-add-marker").hidden && markerBrandSelect.options.length > 25 &&
      markerBrandSelect.options[0].value === "__custom__" &&
      Array.from(markerBrandSelect.options).slice(1).every(function (option, index, options) {
        return index === 0 || options[index - 1].textContent.localeCompare(option.textContent, "ru") <= 0;
      }));
    markerBrandSelect.value = "__custom__";
    markerBrandSelect.dispatchEvent(new window.Event("change", { bubbles: true }));
    document.getElementById("custom-marker-new-brand").value = "QA Marker Brand";
    document.getElementById("custom-marker-code").value = "QA-1";
    document.getElementById("custom-marker-name").value = "Тестовый коралл";
    document.getElementById("custom-marker-hex").value = "#C96A76";
    document.getElementById("form-add-marker").dispatchEvent(
      new window.Event("submit", { bubbles: true, cancelable: true }));
    assert("A custom brand and marker save from the modal",
      db.getState().brands.indexOf("QA Marker Brand") !== -1 &&
      db.getState().markers.some(function (marker) {
        return marker.brand === "QA Marker Brand" && marker.code === "QA-1";
      }));
    assert("Adding a custom marker closes the form and keeps the wishlist count",
      document.getElementById("modal-add-marker").hidden &&
      document.getElementById("wishlist-count").textContent.indexOf("1 маркеров") !== -1);
  } else {
    assert("+ Новый набор button found (#btn-add-kit or data-action)", false, "not found");
  }
  assert("Brand catalog CSS uses a 2-column grid",
    /\.brand-rainbow-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)/s.test(css));
  assert("Add Book catalog uses a two-column grid with portrait covers",
    /\.book-cover-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*1fr\)/s.test(css) &&
    /\.book-cover-thumb\s*\{[^}]*aspect-ratio:\s*3\s*\/\s*4/s.test(css));
  assert("Modal and bottom-sheet widths are capped at 480px",
    /(?:\.modal-card,\s*\.bottom-sheet,\s*#sheet-add-kit,\s*#modal-add-kit)[^{]*\{[^}]*width:\s*100%[^}]*max-width:\s*480px[^}]*box-sizing:\s*border-box/s.test(css));
  assert("Completed page tiles use the brand accent fill",
    /\.page-cell\.done\[aria-pressed="true"\]\s*\{[^}]*background:\s*#B86B70/i.test(css));

  // 16. Book detail page, page progress persistence, custom cover, and back action
  if (db.getState().books.length === 0) {
    db.addBook("QA test book", 12);
    window.uiBooksRefresh();
  }
  const testBook = db.getState().books[0];
  const bookButton = testBook && document.querySelector('#books-list .book-open[data-book-id="' + testBook.id + '"]');
  assert("A book is available for detail-page interaction", !!bookButton);
  if (bookButton) {
    const testState = db.getState();
    const previousOwnedKits = testState.ownedKits.slice();
    const ownedMarker = testState.markers[0];
    testState.ownedKits = [ownedMarker.brand];
    db.addPageSymbols(testBook.id, 1, [{ symbol: "1", hex: ownedMarker.hex }]);
    db.setPageStatus(testBook.id, 1, "none");
    bookButton.click();
    const shelf = document.getElementById("books-shelf-container");
    const detail = document.getElementById("book-detail-view");
    assert("Opening a book hides the shelf and shows only its detail view",
      shelf.hidden && !detail.hidden && document.getElementById("page-detail-view").hidden &&
      document.getElementById("segmented-pill").hidden && document.getElementById("bottom-nav").hidden);
    assert("Book detail renders the illustrated cover", !!document.querySelector("#detail-book-cover .book-cover-box"));

    const pageOne = document.querySelector('#pages-grid .page-cell[data-page-number="1"]');
    assert("Book detail renders page 1 as a clean numbered tile", !!pageOne &&
      pageOne.textContent.indexOf("1") !== -1 && pageOne.textContent.indexOf("none") === -1);
    if (pageOne) pageOne.click();
    assert("Page tile opens the Страница N detail view",
      document.getElementById("page-detail-view") && !document.getElementById("page-detail-view").hidden &&
      document.getElementById("page-detail-title").textContent.indexOf("Страница") !== -1);
    assert("Page detail exposes timer, status, edit and share controls",
      !!document.getElementById("btn-page-timer") &&
      !!document.getElementById("btn-page-timer-reset") &&
      !!document.getElementById("page-status-select") &&
      !!document.getElementById("btn-edit-page-symbols") &&
      !!document.getElementById("btn-share-page-palette"));
    const pageActionBar = document.querySelector(".page-palette-actions");
    const ownedScopeButton = document.querySelector('[data-marker-scope="owned"]');
    const allScopeButton = document.querySelector('[data-marker-scope="all"]');
    const scopedMatchBrand = document.querySelector(".page-symbol-row .page-symbol-marker span");
    assert("Page detail keeps only the three clean palette actions",
      pageActionBar && pageActionBar.children.length === 3 &&
      pageActionBar.querySelector("summary").textContent.trim() === "📷 Пипетка / Сканер" &&
      document.getElementById("btn-share-page-palette").textContent.trim() === "☁️ Поделиться палитрой" &&
      document.getElementById("page-action-toolbar").hidden);
    assert("Page palette defaults to owned kits and restricts its matches",
      ownedScopeButton && ownedScopeButton.getAttribute("aria-pressed") === "true" &&
      allScopeButton && scopedMatchBrand && scopedMatchBrand.textContent === ownedMarker.brand);
    if (allScopeButton) allScopeButton.click();
    const allScopeButtonAfter = document.querySelector('[data-marker-scope="all"]');
    assert("Page palette can switch to the full marker database",
      allScopeButtonAfter && allScopeButtonAfter.getAttribute("aria-pressed") === "true" &&
      allScopeButtonAfter.textContent.indexOf("Вся база (") === 0);
    testState.ownedKits = previousOwnedKits;
    const workingCell = document.querySelector('#pages-grid .page-cell[data-page-number="1"]');
    const workingBook = db.getState().books.find(function (book) { return book.id === testBook.id; });
    assert("First page tap marks В работе with the amber badge",
      workingBook.pages["1"].status === "in_progress" && workingCell.classList.contains("in_progress") &&
      workingCell.textContent.indexOf("🖌 В работе") !== -1);
    assert("In-progress pages update the live header badge",
      document.getElementById("detail-in-progress-count").textContent === "В работе: 1");
    assert("Starting a page immediately increments Creative Rhythm",
      document.getElementById("creative-days-count").textContent === "1");
    if (workingCell) workingCell.click();
    const completedBook = db.getState().books.find(function (book) { return book.id === testBook.id; });
    const savedDb = JSON.parse(window.localStorage.getItem("KOLORIUM_DB_V1"));
    const savedBook = savedDb.books.find(function (book) { return book.id === testBook.id; });
    const completedCell = document.querySelector('#pages-grid .page-cell[data-page-number="1"]');
    assert("Tapping page 1 marks it complete without rendering none",
      completedBook.pages["1"].status === "done" && completedCell.classList.contains("done") &&
      completedCell.textContent.indexOf("✓") !== -1 && completedCell.textContent.indexOf("none") === -1);
    assert("Page completion updates progress and persists to localStorage",
      document.getElementById("detail-progress-label").textContent.indexOf("1 / " + completedBook.totalPages) === 0 &&
      savedBook.pages["1"].status === "done");
    const today = new Date();
    const todayKey = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" +
      String(today.getDate()).padStart(2, "0");
    assert("Completing a page logs today's creative rhythm",
      db.getState().activeCreativeDates.indexOf(todayKey) !== -1);
    assert("Third page tap cycles back to the clean empty state", (function () {
      completedCell.click();
      const emptyCell = document.querySelector('#pages-grid .page-cell[data-page-number="1"]');
      return db.getState().books.find(function (book) { return book.id === testBook.id; }).pages["1"].status === "none" &&
        emptyCell.textContent.trim() === "1" && !emptyCell.textContent.includes("none");
    })());
    const pageOneAgain = document.querySelector('#pages-grid .page-cell[data-page-number="1"]');
    pageOneAgain.click();
    document.querySelector('#pages-grid .page-cell[data-page-number="1"]').click();
    const sharePageButton = document.getElementById("btn-share-book-page");
    sharePageButton.click();
    const shareModal = document.getElementById("modal-community-post");
    const communityBook = document.getElementById("community-book");
    assert("Book detail share opens Выложить работу with a populated shelf-first book dropdown",
      !shareModal.hidden && communityBook.options.length >= 50 && communityBook.options[0].value === testBook.id);
    assert("Book detail share preselects the current book and latest page",
      communityBook.value === testBook.id && document.getElementById("community-page").value === "1");
    shareModal.querySelector("[data-modal-close]").click();

    const coverButton = document.getElementById("btn-upload-book-cover");
    const coverInput = document.getElementById("book-cover-file");
    let filePickerOpened = false;
    const originalInputClick = coverInput.click;
    coverInput.click = function () { filePickerOpened = true; };
    coverButton.click();
    coverInput.click = originalInputClick;
    assert("Custom cover button opens the image picker", filePickerOpened);

    const originalImage = window.Image;
    const originalCreateObjectURL = window.URL.createObjectURL;
    const originalRevokeObjectURL = window.URL.revokeObjectURL;
    const originalCanvasContext = window.HTMLCanvasElement.prototype.getContext;
    const originalCanvasToDataURL = window.HTMLCanvasElement.prototype.toDataURL;
    window.URL.createObjectURL = function () { return "blob:cover-test"; };
    window.URL.revokeObjectURL = function () {};
    window.Image = function () {
      this.naturalWidth = 600;
      this.naturalHeight = 800;
      Object.defineProperty(this, "src", {
        set: function () {
          const image = this;
          setTimeout(function () { image.onload(); }, 0);
        }
      });
    };
    window.HTMLCanvasElement.prototype.getContext = function () {
      return { fillRect: function () {}, drawImage: function () {} };
    };
    window.HTMLCanvasElement.prototype.toDataURL = function () {
      return "data:image/jpeg;base64,Y292ZXI=";
    };
    Object.defineProperty(coverInput, "files", {
      configurable: true,
      value: [new window.File(["cover"], "cover.png", { type: "image/png" })]
    });
    coverInput.dispatchEvent(new window.Event("change", { bubbles: true }));
    await new Promise(function (resolve) { setTimeout(resolve, 10); });
    const coveredBook = db.getState().books.find(function (book) { return book.id === testBook.id; });
    assert("Uploading a custom cover stores JPEG data and updates detail",
      coveredBook.customCoverDataUrl === "data:image/jpeg;base64,Y292ZXI=" &&
      !!document.querySelector("#detail-book-cover img.book-cover-img"));
    window.Image = originalImage;
    window.URL.createObjectURL = originalCreateObjectURL;
    window.URL.revokeObjectURL = originalRevokeObjectURL;
    window.HTMLCanvasElement.prototype.getContext = originalCanvasContext;
    window.HTMLCanvasElement.prototype.toDataURL = originalCanvasToDataURL;

    document.getElementById("btn-back").click();
    assert("Back arrow returns to the shelf and restores navigation",
      !shelf.hidden && detail.hidden && !document.getElementById("segmented-pill").hidden &&
      !document.getElementById("bottom-nav").hidden);
    assert("Books counter reflects the exact live library count",
      document.getElementById("books-count").textContent === "Книги (" + db.getState().books.length + ")");
  }

  // 16. + Добавить работу (#btn-open-add-work) opens Add Work modal
  const addWorkBtn = document.getElementById("btn-open-add-work");
  if (addWorkBtn) {
    addWorkBtn.click();
    const modal = document.getElementById("modal-add-work");
    assert("+ Добавить работу -> Add Work modal opens (hidden=false)", !modal.hidden, modal ? "hidden=" + modal.hidden : "no modal");
    const workBookSelect = document.getElementById("work-book");
    assert("Выложить работу Книга dropdown contains shelf and catalog entries",
      workBookSelect.options.length >= 50 && workBookSelect.options[0].value === testBook.id);
    workBookSelect.value = "__custom__";
    workBookSelect.dispatchEvent(new window.Event("change", { bubbles: true }));
    assert("Choosing Другая reveals the custom book input",
      !document.getElementById("work-custom-book").hidden &&
      document.getElementById("work-custom-book").required);
    if (modal && !modal.hidden) {
      const style = window.getComputedStyle(modal);
      assert("Add Work modal display when open", style.display === "grid" || style.display === "block", style.display);
    }
    if (modal) modal.hidden = true;
  } else {
    assert("+ Добавить работу button found", false, "not found");
  }

  // 17. + Выложить работу в ленту (#btn-open-community-composer) opens Community Post modal
  const composerBtn = document.getElementById("btn-open-community-composer");
  if (composerBtn) {
    composerBtn.click();
    const modal = document.getElementById("modal-community-post");
    assert("+ Выложить работу в ленту -> Community Post modal opens (hidden=false)", !modal.hidden, modal ? "hidden=" + modal.hidden : "no modal");
    if (modal && !modal.hidden) {
      const style = window.getComputedStyle(modal);
      assert("Community Post modal display when open", style.display === "grid" || style.display === "block", style.display);
    }
    if (modal) modal.hidden = true;
  } else {
    assert("+ Выложить работу в ленту button found", false, "not found");
  }

  // 18. Picker Добавить button adds marker + toast
  const pickerTab = document.querySelector('#bottom-nav .nav-button[data-tab="picker"]');
  if (pickerTab) {
    pickerTab.click();
    const addButtons = document.querySelectorAll("#picker-matches button");
    if (addButtons.length > 0) {
      addButtons[0].click();
      const toastEl = document.getElementById("cloud-notice");
      assert("Picker Добавить shows toast", toastEl && !toastEl.hidden, toastEl ? "hidden=" + toastEl.hidden : "no toast");
    } else {
      assert("Picker Добавить: no matches yet (color not sampled)", true, "no matches rendered");
    }
    myBtn.click();
  } else {
    assert("Picker tab for Добавить test", false, "picker tab not found");
  }

  // 19. Picker scope toggle present
  const scopeToggle = document.getElementById("picker-scope-owned");
  assert("Picker scope toggle present", !!scopeToggle);

  // 20. Picker dropzone present
  const dropzone = document.getElementById("picker-dropzone");
  assert("Picker dropzone present", !!dropzone);

  // 21. Picker canvas present
  const pickerCanvas = document.getElementById("picker-canvas");
  assert("Picker canvas present", !!pickerCanvas);

  // 22. Kit detail sheet present
  const kitDetailSheet = document.getElementById("bottom-sheet-kit-detail");
  assert("Kit detail sheet present", !!kitDetailSheet);

  // 23. Kit boxes sheet present
  const kitBoxesSheet = document.getElementById("bottom-sheet-kit-boxes");
  assert("Kit boxes sheet present", !!kitBoxesSheet);

  // 24. Gallery tabs present
  const galleryTabs = document.querySelectorAll(".gallery-tab");
  assert("Gallery tabs present", galleryTabs.length === 2, "found " + galleryTabs.length);

  // 25. All closed modals hidden (computed style)
  const modals = document.querySelectorAll(".modal-backdrop[hidden]");
  let allModalsHidden = true;
  modals.forEach(function (m) {
    const style = window.getComputedStyle(m);
    if (style.display !== "none" && style.pointerEvents !== "none") allModalsHidden = false;
  });
  assert("All closed modals hidden or pointer-events:none (" + modals.length + ")", allModalsHidden);

  // 26. All closed bottom sheets hidden (computed style)
  const sheets = document.querySelectorAll(".bottom-sheet[hidden]");
  let allSheetsHidden = true;
  sheets.forEach(function (s) {
    const style = window.getComputedStyle(s);
    if (style.display !== "none" && style.pointerEvents !== "none") allSheetsHidden = false;
  });
  assert("All closed bottom sheets hidden or pointer-events:none (" + sheets.length + ")", allSheetsHidden);

  // 27. Achievements grid contains 20 badges
  profileBtn.click();
  const achievementGrid = document.getElementById("achievement-grid");
  const badges = achievementGrid ? achievementGrid.querySelectorAll(".achievement-badge") : [];
  assert("Achievements grid has 20 badges", badges.length === 20, "found " + badges.length);
  const progressEl = document.getElementById("achievement-progress");
  assert("Achievement progress reflects the unlocked total",
    progressEl && progressEl.textContent === (db.getState().unlockedAchievements || []).length + " / 20",
    progressEl ? progressEl.textContent : "missing");
  myBtn.click();

  // 28. Cloud copy card button has visible text
  const cloudBtn = document.getElementById("btn-auth-sync");
  assert("Cloud copy button has text", cloudBtn && cloudBtn.textContent.trim().length > 0, cloudBtn ? "'" + cloudBtn.textContent + "'" : "missing");
  const originalSyncUserSave = window.KoloriumCloud.syncUserSave;
  const originalClearAuthSession = window.KoloriumCloud.clearAuthSession;
  let syncReceivedDb = null;
  let authSessionCleared = 0;
  window.KoloriumCloud.syncUserSave = function (candidateDb) {
    syncReceivedDb = candidateDb;
    return Promise.resolve({ direction: "uploaded" });
  };
  window.KoloriumCloud.clearAuthSession = function () { authSessionCleared += 1; };
  db.setAuthUser(null);
  core.renderProfile();
  cloudBtn.click();
  assert("Signed-out Profile sync opens the welcome sign-in screen",
    !document.getElementById("auth-welcome-screen").hidden);
  document.getElementById("btn-auth-guest").click();
  db.setAuthUser({ id: "profile-sync-qa", email: "tester@example.com" });
  core.renderProfile();
  cloudBtn.click();
  await new Promise(function (resolve) { setTimeout(resolve, 0); });
  assert("Signed-in Profile sync calls syncUserSave with KoloriumDB",
    syncReceivedDb === db &&
    document.getElementById("profile-auth-status").textContent === "Синхронизация завершена.");
  document.getElementById("btn-auth-signout").click();
  assert("Profile sign-out clears the cloud session and local auth state",
    authSessionCleared === 1 && db.getState().authUser === null &&
    document.getElementById("profile-auth-status").textContent === "Вы вышли из облачного профиля.");
  window.KoloriumCloud.syncUserSave = originalSyncUserSave;
  window.KoloriumCloud.clearAuthSession = originalClearAuthSession;

  // 29. PRO card button has visible text
  const proBtn = document.getElementById("btn-profile-pro");
  assert("PRO card button has text", proBtn && proBtn.textContent.trim().length > 0, proBtn ? "'" + proBtn.textContent + "'" : "missing");

  // 30. Wishlist card replaces duplicate Мои наборы
  const wishlistTitle = document.getElementById("wishlist-title");
  assert("Wishlist card title = Список докупки (Вишлист 🛒)", wishlistTitle && wishlistTitle.textContent.indexOf("Вишлист") !== -1, wishlistTitle ? wishlistTitle.textContent : "missing");

  // 31. Picker: owned and full-database matches, delta list, and disclaimer
  pickerTab.click();
  const pickerDisclaimer = document.getElementById("picker-color-disclaimer");
  assert("Picker screen displays the screen-color accuracy note",
    pickerDisclaimer && !pickerDisclaimer.hidden && pickerDisclaimer.getAttribute("role") === "note" &&
    pickerDisclaimer.textContent.trim() ===
      "⚠️ Возможны небольшие расхождения оттенков: камера, освещение и экран искажают цвет. Для 100% точности сверяйте номер с живой бумажной выкраской.");
  assert("Picker implementation uses 5x5 neighborhood averaging",
    /px\s*-\s*2/.test(uiPickerJs) && /py\s*\+\s*3/.test(uiPickerJs) &&
    /getImageData\(left,\s*top/.test(uiPickerJs));
  window.uiPickerSetColor("#C96A76");
  const allDatabaseMatches = document.querySelectorAll("#picker-matches .picker-match");
  assert("Picker returns up to five full-database matches with ΔE values",
    allDatabaseMatches.length > 0 && allDatabaseMatches.length <= 5 &&
    allDatabaseMatches[0].querySelector(".picker-match-info strong").textContent.indexOf("ΔE") !== -1);
  assert("Picker match cards display human-readable accuracy badges",
    Array.from(allDatabaseMatches).every(function (row) {
      return /Точное совпадение|Близкий тон|Примерный/.test(row.textContent);
    }));
  scopeToggle.checked = true;
  scopeToggle.dispatchEvent(new window.Event("change", { bubbles: true }));
  const ownedMatches = document.querySelectorAll("#picker-matches .picker-match");
  assert("Picker limits results to the user's kits when selected",
    ownedMatches.length > 0 && ownedMatches.length <= 5 &&
    Array.from(ownedMatches).every(function (row) {
      return db.getState().kits.some(function (kit) {
        return row.querySelector(".picker-match-info span").textContent.indexOf(kit.brand) !== -1;
      }) || db.getState().ownedKits.some(function (brand) {
        return row.querySelector(".picker-match-info span").textContent.indexOf(brand) !== -1;
      });
    }));
  const pickerAddButton = document.querySelector("#picker-matches button");
  if (pickerAddButton) pickerAddButton.click();
  assert("Picker Добавить updates the owned collection and shows a confirmation",
    pickerAddButton && !document.getElementById("cloud-notice").hidden);
  scopeToggle.checked = false;
  scopeToggle.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert("Picker returns to full-database results when the scope is cleared",
    document.querySelectorAll("#picker-matches .picker-match").length > 0);

  const pickerFile = document.getElementById("picker-file");
  const pickerTestCanvas = document.getElementById("picker-canvas");
  const pickerImageActions = document.getElementById("picker-image-actions");
  const pickerDropzone = document.getElementById("picker-dropzone");
  const pickerMatches = document.getElementById("picker-matches");
  const pickerChartSwatches = [
    { hex: "#E53935", rgb: [229, 57, 53], family: "red" },
    { hex: "#FDD835", rgb: [253, 216, 53], family: "yellow" },
    { hex: "#1E88E5", rgb: [30, 136, 229], family: "blue" },
    { hex: "#43A047", rgb: [67, 160, 71], family: "green" },
    { hex: "#8E24AA", rgb: [142, 36, 170], family: "violet" }
  ];
  const originalPickerImageConstructor = window.Image;
  const pickerTestCreateObjectURL = window.URL.createObjectURL;
  const pickerTestRevokeObjectURL = window.URL.revokeObjectURL;
  const originalPickerContext = window.HTMLCanvasElement.prototype.getContext;
  const originalPickerInputClick = pickerFile.click;
  let pickerInputOpened = false;
  window.URL.createObjectURL = function () { return "blob:picker-chart-test"; };
  window.URL.revokeObjectURL = function () {};
  window.Image = function () {
    this.width = 500;
    this.height = 100;
    this.naturalWidth = 500;
    this.naturalHeight = 100;
    Object.defineProperty(this, "src", {
      set: function () {
        const image = this;
        setTimeout(function () { image.onload(); }, 0);
      }
    });
  };
  window.HTMLCanvasElement.prototype.getContext = function () {
    return {
      drawImage: function () {},
      getImageData: function (x) {
        const swatch = pickerChartSwatches[Math.min(4, Math.floor(x / 100))];
        return { data: swatch.rgb.concat(255) };
      }
    };
  };
  pickerCanvas.getBoundingClientRect = function () {
    return { left: 0, top: 0, width: 500, height: 100 };
  };
  Object.defineProperty(pickerFile, "files", {
    configurable: true,
    value: [new window.File(["chart"], "chart.png", { type: "image/png" })]
  });
  pickerFile.dispatchEvent(new window.Event("change", { bubbles: true }));
  await new Promise(function (resolve) { setTimeout(resolve, 0); });
  assert("Picker image upload reveals the canvas and photo controls",
    !pickerTestCanvas.hidden && pickerDropzone.hidden && !pickerImageActions.hidden &&
    document.getElementById("btn-picker-replace-image").textContent === "📷 Загрузить другое" &&
    document.getElementById("btn-picker-clear-image").textContent === "✕ Убрать фото" &&
    pickerFile.value === "");
  pickerFile.click = function () { pickerInputOpened = true; };
  document.getElementById("btn-picker-replace-image").click();
  assert("Picker Загрузить другое reopens the image chooser", pickerInputOpened);
  pickerFile.click = originalPickerInputClick;
  pickerChartSwatches.forEach(function (swatch, index) {
    pickerCanvas.dispatchEvent(new window.MouseEvent("click", {
      bubbles: true,
      clientX: index * 100 + 50,
      clientY: 50
    }));
    const capturedHex = document.getElementById("picker-hex").textContent;
    const matches = Array.from(pickerMatches.querySelectorAll(".picker-match"));
    const topMatch = matches[0];
    const topColor = topMatch && topMatch.querySelector(".picker-match-swatch").style.background;
    const rgb = topColor && topColor.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    const markerRgb = rgb ? rgb.slice(1).map(Number) : [];
    const deltaText = topMatch && topMatch.querySelector(".picker-match-info strong").textContent;
    const delta = deltaText && Number((deltaText.match(/ΔE\s+([0-9.]+)/) || [])[1]);
    const familyMatches = markerRgb.length === 3 && (
      (swatch.family === "red" && markerRgb[0] > markerRgb[1] * 1.35 && markerRgb[0] > markerRgb[2] * 1.35) ||
      (swatch.family === "yellow" && markerRgb[0] > markerRgb[2] * 1.3 && markerRgb[1] > markerRgb[2] * 1.3) ||
      (swatch.family === "blue" && markerRgb[2] > markerRgb[0] * 1.25 && markerRgb[2] > markerRgb[1] * 1.15) ||
      (swatch.family === "green" && markerRgb[1] > markerRgb[0] * 1.25 && markerRgb[1] > markerRgb[2] * 1.15) ||
      (swatch.family === "violet" && markerRgb[0] > markerRgb[1] * 1.4 && markerRgb[2] > markerRgb[1] * 1.4)
    );
    assert("Picker color chart " + swatch.family + " sample captures the exact hex and has five close family matches",
      capturedHex === swatch.hex && matches.length === 5 && familyMatches && Number.isFinite(delta) && delta < 35,
      capturedHex + " / " + (topMatch ? deltaText + " · " + topColor : "no match"));
  });
  document.getElementById("btn-picker-clear-image").click();
  assert("Picker Убрать фото restores the upload dropzone and clears the sample",
    pickerTestCanvas.hidden && !pickerDropzone.hidden && pickerImageActions.hidden &&
    pickerFile.value === "" && pickerMatches.hidden && pickerMatches.children.length === 0 &&
    document.getElementById("picker-hex").textContent === "#------");
  window.Image = originalPickerImageConstructor;
  if (pickerTestCreateObjectURL) window.URL.createObjectURL = pickerTestCreateObjectURL;
  else delete window.URL.createObjectURL;
  if (pickerTestRevokeObjectURL) window.URL.revokeObjectURL = pickerTestRevokeObjectURL;
  else delete window.URL.revokeObjectURL;
  window.HTMLCanvasElement.prototype.getContext = originalPickerContext;
  delete pickerCanvas.getBoundingClientRect;

  // 32. Gallery, weekly theme, monthly digest, and the monthly shade action
  galleryBtn.click();
  document.getElementById("btn-gallery-community").click();
  const communityCards = document.querySelectorAll("#community-feed-list .community-post-card");
  const communityFeedCount = communityCards.length;
  assert("Gallery and community feed contain no artificial showcase cards",
    !document.querySelector("#view-gallery [data-showcase-artwork]") &&
    !document.querySelector("#community-feed-list .community-showcase-preview") &&
    !document.body.textContent.includes("Подборка Kolorium") &&
    uiCoreJs.indexOf("COMMUNITY_SHOWCASE_WORKS") === -1);
  assert("Personal gallery contains only saved user artworks",
    document.querySelectorAll("#gallery-grid .gallery-card").length === db.getState().artworks.length);
  assert("Community feed cards are not synthetic showcase posts",
    Array.from(communityCards).every(function (card) {
      return !!card.dataset.postId && card.dataset.postId.indexOf("showcase-") !== 0 &&
        card.textContent.indexOf("Подборка Kolorium") === -1;
    }), "community cards: " + communityFeedCount);
  assert("Weekly theme displays the live artwork count",
    document.getElementById("theme-week-work-count").textContent ===
      "Работ в ленте: " + communityFeedCount,
    document.getElementById("theme-week-work-count").textContent);
  assert("Community feed displays a non-empty weekly theme prompt and publish action",
    document.getElementById("theme-week-card").textContent.indexOf("Участвовать и выложить работу") !== -1 &&
    document.getElementById("theme-week-card").textContent.length > 100);
  document.getElementById("btn-community-digest").click();
  const digestText = document.getElementById("community-digest-panel").textContent;
  assert("Monthly digest includes community highlights and the shade showcase",
    !document.getElementById("community-digest-panel").hidden &&
    digestText.indexOf("Итоги месяца в Колориуме") !== -1 &&
    digestText.indexOf("Пыльная роза") !== -1 &&
    digestText.indexOf("GuangNa 632 · Ohuhu R18 · Copic RV14") !== -1);
  assert("Monthly shade widget keeps its technical HEX out of user-facing text",
    digestText.indexOf("#C96A76") === -1 &&
    window.getComputedStyle(document.querySelector(".monthly-shade-swatch")).backgroundColor !== "");
  const shadeAction = document.getElementById("btn-match-monthly-shade");
  shadeAction.click();
  assert("Monthly shade action opens the Picker with its matching color",
    !document.getElementById("view-picker").hidden &&
    document.getElementById("picker-hex").textContent === "#C96A76");
  galleryBtn.click();
  document.getElementById("btn-gallery-community").click();
  document.getElementById("btn-community-themes").click();
  document.getElementById("btn-theme-week-join").click();
  assert("Weekly theme participation opens the Выложить работу composer",
    !document.getElementById("modal-community-post").hidden &&
    db.getState().themeWeekJoinedId.length > 0);
  document.querySelector("#modal-community-post [data-modal-close]").click();

  // 33. Publish a finished page to both gallery views and increment the Pro counter
  document.getElementById("btn-open-community-composer").click();
  const communityModal = document.getElementById("modal-community-post");
  const communityBookSelect = document.getElementById("community-book");
  assert("Community composer opens with a populated book dropdown",
    !communityModal.hidden && communityBookSelect.options.length >= 50 &&
    communityBookSelect.options[0].value === testBook.id);
  communityBookSelect.value = "__custom__";
  communityBookSelect.dispatchEvent(new window.Event("change", { bubbles: true }));
  assert("Community Другая option reveals a required custom title field",
    !document.getElementById("community-custom-book").hidden &&
    document.getElementById("community-custom-book").required);
  communityBookSelect.value = testBook.id;
  communityBookSelect.dispatchEvent(new window.Event("change", { bubbles: true }));
  document.getElementById("community-author-name").value = "Тестовый автор";
  document.getElementById("community-page").value = "1";
  document.getElementById("community-markers").value = "GuangNa 632, Copic RV14";
  document.getElementById("community-caption").value = "Тестовая публикация из ленты сообщества.";
  const communityPhoto = document.getElementById("community-photo-file");
  communityPhoto.required = false;
  Object.defineProperty(communityPhoto, "files", {
    configurable: true,
    value: [new window.File(["test image"], "artwork.png", { type: "image/png" })]
  });
  const originalImage = window.Image;
  const originalCreateObjectURL = window.URL.createObjectURL;
  const originalRevokeObjectURL = window.URL.revokeObjectURL;
  const originalCanvasContext = window.HTMLCanvasElement.prototype.getContext;
  const originalCanvasToDataURL = window.HTMLCanvasElement.prototype.toDataURL;
  const originalCreateCommunityPost = window.KoloriumCloud.createCommunityPost;
  const canvasExportOptions = [];
  let cloudPhotoPayload = null;
  window.URL.createObjectURL = function () { return "blob:community-test"; };
  window.URL.revokeObjectURL = function () {};
  window.Image = function () {
    this.naturalWidth = 1600;
    this.naturalHeight = 2000;
    Object.defineProperty(this, "src", {
      set: function () {
        const image = this;
        setTimeout(function () { image.onload(); }, 0);
      }
    });
  };
  window.HTMLCanvasElement.prototype.getContext = function () {
    return { fillRect: function () {}, drawImage: function () {} };
  };
  window.HTMLCanvasElement.prototype.toDataURL = function (type, quality) {
    canvasExportOptions.push({ width: this.width, height: this.height, type: type, quality: quality });
    return "data:image/jpeg;base64,dGVzdA==";
  };
  window.KoloriumCloud.createCommunityPost = function (payload) {
    cloudPhotoPayload = payload.photoDataUrl;
    return Promise.resolve([{ id: "community-test-post", created_at: new Date().toISOString() }]);
  };
  document.getElementById("form-community-post").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(function (resolve) { setTimeout(resolve, 100); });
  window.Image = originalImage;
  window.URL.createObjectURL = originalCreateObjectURL;
  window.URL.revokeObjectURL = originalRevokeObjectURL;
  window.HTMLCanvasElement.prototype.getContext = originalCanvasContext;
  window.HTMLCanvasElement.prototype.toDataURL = originalCanvasToDataURL;
  window.KoloriumCloud.createCommunityPost = originalCreateCommunityPost;
  assert("Publishing saves the completed work into Мои работы",
    db.getState().artworks.length === 1 &&
    document.querySelectorAll("#gallery-grid .gallery-card").length === 1,
    document.getElementById("community-post-feedback").textContent);
  assert("The published artwork appears in Лента сообщества",
    document.querySelectorAll("#community-feed-list .community-post-card").length > 0,
    document.getElementById("community-feed-feedback").textContent);
  const cloudPhotoOptions = canvasExportOptions[canvasExportOptions.length - 1];
  assert("Cloud publish compresses the photo to JPEG at quality 0.78 and at most 800px wide",
    cloudPhotoPayload === "data:image/jpeg;base64,dGVzdA==" &&
    cloudPhotoOptions && cloudPhotoOptions.type === "image/jpeg" &&
    cloudPhotoOptions.quality === 0.78 && cloudPhotoOptions.width <= 800);
  assert("Live weekly feed counter updates after publishing",
    document.getElementById("theme-week-work-count").textContent ===
      "Работ в ленте: " + document.querySelectorAll("#community-feed-list .community-post-card").length);
  assert("Publishing a page increments the Pro contribution counter to 1 / 10",
    document.getElementById("profile-pro-contribution").textContent ===
      "Вклад в базу: 1 / 10 страниц до бесплатного Про",
    document.getElementById("profile-pro-contribution").textContent);
  assert("Publishing a page keeps Creative Rhythm visible and active",
    document.getElementById("creative-days-count").textContent === "1");

  const offlineBook = db.getState().books.find(function (book) { return book.id === testBook.id; });
  const offlineCreatePost = window.KoloriumCloud.createCommunityPost;
  const offlineImage = window.Image;
  const offlineCanvasContext = window.HTMLCanvasElement.prototype.getContext;
  const offlineCanvasToDataUrl = window.HTMLCanvasElement.prototype.toDataURL;
  core.openCommunityComposer({
    bookId: offlineBook.id,
    pageNumber: 1,
    photoDataUrl: "data:image/jpeg;base64,dGVzdA=="
  });
  document.getElementById("community-author-name").value = "Тестовый автор";
  document.getElementById("community-page").value = "1";
  window.Image = function () {
    this.naturalWidth = 80;
    this.naturalHeight = 100;
    Object.defineProperty(this, "src", {
      set: function () {
        const image = this;
        setTimeout(function () { image.onload(); }, 0);
      }
    });
  };
  window.HTMLCanvasElement.prototype.getContext = function () {
    return { fillRect: function () {}, drawImage: function () {} };
  };
  window.HTMLCanvasElement.prototype.toDataURL = function () {
    return "data:image/jpeg;base64,dGVzdA==";
  };
  window.KoloriumCloud.createCommunityPost = function () {
    return Promise.reject(new Error("Simulated offline connection."));
  };
  document.getElementById("form-community-post").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(function (resolve) { setTimeout(resolve, 100); });
  assert("Offline publication preserves the work and shows the friendly fallback without console errors",
    db.getState().artworks.length === 2 &&
    document.getElementById("community-feed-feedback").textContent ===
      "Работа сохранена в вашей коллекции (офлайн-режим)." &&
    errors.every(function (error) {
      return error.indexOf("Simulated offline connection") === -1;
    }));
  window.Image = offlineImage;
  window.HTMLCanvasElement.prototype.getContext = offlineCanvasContext;
  window.HTMLCanvasElement.prototype.toDataURL = offlineCanvasToDataUrl;
  window.KoloriumCloud.createCommunityPost = offlineCreatePost;

  // 34. Community feed reactions and comments work offline and through cloud APIs
  galleryBtn.click();
  document.getElementById("btn-gallery-community").click();
  const originalToggleLike = window.KoloriumCloud.toggleLikeCommunityPost;
  const originalFetchComments = window.KoloriumCloud.fetchPostComments;
  const originalAddComment = window.KoloriumCloud.addPostComment;
  const originalIsPostLiked = window.KoloriumCloud.isCommunityPostLiked;
  let localCloudCalls = 0;
  window.KoloriumCloud.toggleLikeCommunityPost = function () { localCloudCalls += 1; return Promise.resolve(); };
  window.KoloriumCloud.fetchPostComments = function () { localCloudCalls += 1; return Promise.resolve([]); };
  window.KoloriumCloud.addPostComment = function () { localCloudCalls += 1; return Promise.resolve([]); };
  const localArtworkId = db.getState().artworks[0].id;
  let localLikeButton = Array.from(document.querySelectorAll(".community-post-like")).find(function (button) {
    return button.dataset.postId === localArtworkId;
  });
  if (localLikeButton) localLikeButton.click();
  localLikeButton = Array.from(document.querySelectorAll(".community-post-like")).find(function (button) {
    return button.dataset.postId === localArtworkId;
  });
  assert("Local artwork like toggles immediately and persists offline without cloud calls",
    localLikeButton && localLikeButton.getAttribute("aria-pressed") === "true" &&
    localLikeButton.textContent === "♥ 1" &&
    JSON.parse(window.localStorage.getItem("KOLORIUM_LOCAL_LIKES")).indexOf(localArtworkId) !== -1 &&
    localCloudCalls === 0);
  if (localLikeButton) localLikeButton.click();
  localLikeButton = Array.from(document.querySelectorAll(".community-post-like")).find(function (button) {
    return button.dataset.postId === localArtworkId;
  });
  assert("Second local like tap removes the saved reaction",
    localLikeButton && localLikeButton.getAttribute("aria-pressed") === "false" &&
    localLikeButton.textContent === "♥ 0" &&
    JSON.parse(window.localStorage.getItem("KOLORIUM_LOCAL_LIKES")).indexOf(localArtworkId) === -1);
  const localCommentButton = Array.from(document.querySelectorAll(".community-post-comment")).find(function (button) {
    return button.dataset.postId === localArtworkId;
  });
  if (localCommentButton) localCommentButton.click();
  document.getElementById("comment-author-name").value = "Тестовый автор";
  document.getElementById("comment-body").value = "Комментарий офлайн.";
  document.getElementById("form-post-comment").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(function (resolve) { setTimeout(resolve, 0); });
  const localComments = JSON.parse(window.localStorage.getItem("KOLORIUM_LOCAL_COMMENTS"));
  const localCommentCountButton = Array.from(document.querySelectorAll(".community-post-comment")).find(function (button) {
    return button.dataset.postId === localArtworkId;
  });
  assert("Local artwork comments persist and update the feed count without cloud calls",
    !document.getElementById("modal-post-comments").hidden &&
    localComments[localArtworkId].length === 1 &&
    localComments[localArtworkId][0].body === "Комментарий офлайн." &&
    localCommentCountButton.textContent === "💬 1" && localCloudCalls === 0);
  document.querySelector("#modal-post-comments [data-modal-close]").click();

  const originalCommunityPosts = core.state.communityPosts.slice();
  const remotePost = {
    id: "remote-qa-post",
    author_name: "Удалённый автор",
    book_title: "Удалённая книга",
    page_number: 2,
    likes_count: 4,
    comments_count: 1
  };
  let remoteLiked = false;
  let remoteLikeArguments = null;
  let fetchedRemotePostId = null;
  let addedRemoteComment = null;
  window.KoloriumCloud.isCommunityPostLiked = function (postId) {
    return postId === remotePost.id && remoteLiked;
  };
  window.KoloriumCloud.toggleLikeCommunityPost = function (postId) {
    remoteLikeArguments = [postId];
    remoteLiked = !remoteLiked;
    return Promise.resolve({ liked: remoteLiked, likesCount: remotePost.likes_count + (remoteLiked ? 1 : -1) });
  };
  window.KoloriumCloud.fetchPostComments = function (postId) {
    fetchedRemotePostId = postId;
    return Promise.resolve([{ author_name: "Другой автор", body: "Уже опубликованный комментарий." }]);
  };
  window.KoloriumCloud.addPostComment = function (postId, authorName, body) {
    addedRemoteComment = [postId, authorName, body];
    return Promise.resolve([{ author_name: authorName, body: body }]);
  };
  core.state.communityPosts = [remotePost];
  core.renderCommunityFeed();
  let remoteLikeButton = document.querySelector('.community-post-like[data-post-id="remote-qa-post"]');
  if (remoteLikeButton) remoteLikeButton.click();
  await new Promise(function (resolve) { setTimeout(resolve, 0); });
  remoteLikeButton = document.querySelector('.community-post-like[data-post-id="remote-qa-post"]');
  assert("Remote post likes use the count returned by the cloud API",
    remoteLikeArguments && remoteLikeArguments[0] === "remote-qa-post" &&
    remoteLikeArguments.length === 1 && remoteLikeButton.getAttribute("aria-pressed") === "true" &&
    remoteLikeButton.textContent === "♥ 5",
    JSON.stringify(remoteLikeArguments) + " / " + (remoteLikeButton && remoteLikeButton.textContent) +
      " / " + (remoteLikeButton && remoteLikeButton.getAttribute("aria-pressed")));
  document.querySelector('.community-post-comment[data-post-id="remote-qa-post"]').click();
  await new Promise(function (resolve) { setTimeout(resolve, 0); });
  assert("Remote post comments load through fetchPostComments",
    fetchedRemotePostId === "remote-qa-post" &&
    document.getElementById("post-comments-list").textContent.indexOf("Уже опубликованный комментарий.") !== -1);
  document.getElementById("comment-author-name").value = "Тестовый автор";
  document.getElementById("comment-body").value = "Комментарий онлайн.";
  document.getElementById("form-post-comment").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(function (resolve) { setTimeout(resolve, 0); });
  assert("Remote post comments submit through addPostComment",
    addedRemoteComment && addedRemoteComment[0] === "remote-qa-post" &&
    addedRemoteComment[1] === "Тестовый автор" && addedRemoteComment[2] === "Комментарий онлайн." &&
    document.getElementById("post-comment-feedback").textContent === "Комментарий опубликован.");
  document.querySelector("#modal-post-comments [data-modal-close]").click();
  window.KoloriumCloud.toggleLikeCommunityPost = originalToggleLike;
  window.KoloriumCloud.fetchPostComments = originalFetchComments;
  window.KoloriumCloud.addPostComment = originalAddComment;
  window.KoloriumCloud.isCommunityPostLiked = originalIsPostLiked;
  core.state.communityPosts = originalCommunityPosts;
  core.renderCommunityFeed();

  // 35. Profile Pro modal, wishlist drawer, backup export, and language switching
  profileBtn.click();
  proBtn.click();
  assert("Оформить Kolorium Про opens the status modal with both ways to get Pro",
    !document.getElementById("modal-pro-paywall").hidden &&
    document.getElementById("pro-contribution-progress").textContent.indexOf("1 / 10") !== -1 &&
    document.getElementById("pro-contribution-copy").textContent.indexOf("поддержав автора") !== -1);
  assert("Profile shows only the primary 10-page Kolorium Pro progress card",
    !document.querySelector("#view-profile .reward-card") &&
    document.getElementById("view-profile").textContent.indexOf("0 / 5") === -1 &&
    document.getElementById("profile-pro-contribution").textContent.indexOf("1 / 10") !== -1);
  const planButtons = Array.from(document.querySelectorAll("#modal-pro-paywall [data-pro-plan]"));
  const planValues = ["30", "90", "180", "365"];
  planValues.forEach(function (plan) {
    const planButton = planButtons.find(function (button) { return button.dataset.proPlan === plan; });
    if (planButton) planButton.click();
    assert("Pro plan " + plan + " days updates selected state and accessibility",
      planButton && core.state.selectedProPlan === plan &&
      planButton.classList.contains("active") &&
      planButton.getAttribute("aria-pressed") === "true" &&
      planButtons.filter(function (button) {
        return button.classList.contains("active") && button.getAttribute("aria-pressed") === "true";
      }).length === 1);
  });
  const originalTelegramPayment = window.KoloriumCloud.openTelegramPayment;
  const originalBoostyPayment = window.KoloriumCloud.openBoosty;
  let telegramPaymentArguments = null;
  let boostyOpened = false;
  window.KoloriumCloud.openTelegramPayment = function (plan, invoiceUrl) {
    telegramPaymentArguments = [plan, invoiceUrl];
  };
  window.KoloriumCloud.openBoosty = function () { boostyOpened = true; };
  document.getElementById("btn-pro-purchase").click();
  assert("Telegram Stars button opens payment for the selected plan and shows feedback",
    telegramPaymentArguments && telegramPaymentArguments[0] === "365" &&
    telegramPaymentArguments[1] === window.KoloriumCloud.TELEGRAM_INVOICE_URL &&
    document.getElementById("pro-purchase-feedback").textContent.length > 0);
  document.getElementById("btn-pro-boosty").click();
  assert("Boosty button opens support and shows confirmation feedback",
    boostyOpened && document.getElementById("pro-purchase-feedback").textContent.length > 0 &&
    document.getElementById("btn-pro-boosty").textContent.trim() === "Поддержать картой РФ на Boosty");
  window.KoloriumCloud.openTelegramPayment = originalTelegramPayment;
  window.KoloriumCloud.openBoosty = originalBoostyPayment;
  document.querySelector("#modal-pro-paywall [data-modal-close]").click();
  document.getElementById("btn-open-wishlist").click();
  const dryMarkerCode = db.getState().markers.find(function (marker) { return marker.isDry; }).code;
  assert("Открыть список opens the Wishlist drawer with the dry marker",
    !document.getElementById("bottom-sheet-wishlist").hidden &&
    document.getElementById("wishlist-drawer-list").textContent.indexOf(dryMarkerCode) !== -1 &&
    document.getElementById("wishlist-drawer-count").textContent.indexOf("1 маркеров") !== -1);
  document.querySelector("#bottom-sheet-wishlist [data-bottom-sheet-close]").click();
  const thresholdBook = db.addBook("QA Pro threshold", 9);
  const savedCommunityPost = window.KoloriumCloud.createCommunityPost;
  window.KoloriumCloud.createCommunityPost = function () { return Promise.resolve(null); };
  for (let pageNumber = 1; pageNumber <= 9; pageNumber += 1) {
    window.uiCore.openCommunityComposer({
      bookId: thresholdBook.id,
      pageNumber: pageNumber,
      photoDataUrl: db.getState().artworks[0].photoDataUrl
    });
    document.getElementById("community-author-name").value = "Тестовый автор";
    document.getElementById("community-page").value = String(pageNumber);
    document.getElementById("form-community-post").dispatchEvent(
      new window.Event("submit", { bubbles: true, cancelable: true }));
    await new Promise(function (resolve) { setTimeout(resolve, 0); });
  }
  window.KoloriumCloud.createCommunityPost = savedCommunityPost;
  assert("Ten distinct Gallery contributions automatically unlock Kolorium Про",
    db.getState().isLifetimePro && db.hasProAccess() &&
    document.getElementById("profile-pro-contribution").textContent.indexOf("10 / 10") !== -1);
  assert("The Pro progress bar reaches its 10-page completion state",
    document.getElementById("profile-pro-progress-track").getAttribute("aria-valuenow") === "10" &&
    document.getElementById("profile-pro-progress").style.width === "100%");
  core.openModal("modal-pro-paywall");
  const originalRedeemPromo = window.KoloriumCloud.redeemOneTimePromoCode;
  let submittedPromoCode = null;
  window.KoloriumCloud.redeemOneTimePromoCode = function (code) {
    submittedPromoCode = code;
    return originalRedeemPromo(code);
  };
  document.getElementById("profile-pro-contribution").textContent = "Старые данные профиля";
  document.getElementById("pro-promo-code").value = "KOLORIUMFAMILY";
  document.getElementById("form-pro-promo").dispatchEvent(
    new window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(function (resolve) { setTimeout(resolve, 0); });
  window.KoloriumCloud.redeemOneTimePromoCode = originalRedeemPromo;
  assert("KOLORIUMFAMILY promo redeems through the cloud API, refreshes Profile, and activates Pro",
    submittedPromoCode === "KOLORIUMFAMILY" && db.hasProAccess() &&
    document.getElementById("profile-pro-contribution").textContent.indexOf("10 / 10") !== -1 &&
    document.getElementById("promo-feedback").textContent.indexOf("Про открыт") !== -1,
    submittedPromoCode + " / " + document.getElementById("profile-pro-contribution").textContent +
      " / " + document.getElementById("promo-feedback").textContent);
  document.querySelector("#modal-pro-paywall [data-modal-close]").click();
  const originalBackupCreateUrl = window.URL.createObjectURL;
  const originalBackupRevokeUrl = window.URL.revokeObjectURL;
  const originalLinkClick = window.HTMLAnchorElement.prototype.click;
  let downloadedBackup = false;
  window.URL.createObjectURL = function (blob) {
    downloadedBackup = blob.type === "application/json";
    return "blob:backup-test";
  };
  window.URL.revokeObjectURL = function () {};
  window.HTMLAnchorElement.prototype.click = function () {};
  document.getElementById("btn-export-backup").click();
  window.URL.createObjectURL = originalBackupCreateUrl;
  window.URL.revokeObjectURL = originalBackupRevokeUrl;
  window.HTMLAnchorElement.prototype.click = originalLinkClick;
  assert("JSON backup export creates a downloadable application/json file",
    downloadedBackup && document.getElementById("backup-feedback").textContent.indexOf("скачана") !== -1);
  const englishLanguageButton = document.querySelector('#profile-language-switcher [data-language="en"]');
  englishLanguageButton.click();
  assert("Language switcher changes to English and persists the setting",
    window.KoloriumI18n.currentLang === "en" &&
    window.localStorage.getItem("KOLORIUM_LANG_SELECTED") === "true");
  document.querySelector('#profile-language-switcher [data-language="ru"]').click();
  assert("Language switcher returns to Russian",
    window.KoloriumI18n.currentLang === "ru");

  // Print results
  const passed = results.filter(function (r) { return r.pass; }).length;
  const total = results.length;
  console.log("\n========================================");
  console.log("VERIFY MODULAR UI RESULTS: " + passed + "/" + total + " passed");
  console.log("========================================");
  results.forEach(function (r) {
    console.log((r.pass ? "PASS" : "FAIL") + ": " + r.name + (r.detail ? " - " + r.detail : ""));
  });
  console.log("========================================");

  if (errors.length > 0) {
    console.log("\nJS ERRORS DURING TEST:");
    errors.forEach(function (e) { console.log("  - " + e); });
  }

  process.exit(passed === total && errors.length === 0 ? 0 : 1);
}
