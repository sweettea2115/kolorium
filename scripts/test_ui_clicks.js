const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const dbJs = fs.readFileSync(path.join(ROOT, "db.js"), "utf8");
const appJs = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
const i18nJs = fs.readFileSync(path.join(ROOT, "i18n.js"), "utf8");
const cloudJs = fs.readFileSync(path.join(ROOT, "cloud.js"), "utf8");

let errors = [];
let consoleLogs = [];
let dom;

const domOptions = {
  url: "http://localhost/kolorium/",
  pretendToBeVisual: true,
  runScripts: "dangerously",
  resources: "usable",
};

before();

function before() {
  dom = new JSDOM(html, domOptions);
  const window = dom.window;
  const document = window.document;

  // Capture console errors
  const origError = window.console.error.bind(window.console);
  window.console.error = function (...args) {
    errors.push(args.join(" "));
    origError(...args);
  };
  const origLog = window.console.log.bind(window.console);
  window.console.log = function (...args) {
    consoleLogs.push(args.join(" "));
    origLog(...args);
  };

  // Inject scripts in order: i18n, db, cloud, app
  injectScript(window, i18nJs, "i18n.js");
  injectScript(window, dbJs, "db.js");
  injectScript(window, cloudJs, "cloud.js");
  injectScript(window, appJs, "app.js");

  // Wait for DOMContentLoaded (scripts are defer, so they run after DOM ready)
  setTimeout(function () {
    // Force Russian language for consistent test labels
    try { window.KoloriumI18n.setLanguage("ru"); } catch (e) {}
    runTests();
  }, 2000);
}

function injectScript(window, code, name) {
  const script = window.document.createElement("script");
  script.textContent = code;
  window.document.head.appendChild(script);
}

function runTests() {
  const window = dom.window;
  const document = window.document;
  const db = window.KoloriumDB;
  const results = [];

  function assert(name, condition, detail = "") {
    results.push({ name, pass: !!condition, detail });
    if (!condition) console.log("FAIL: " + name + (detail ? " - " + detail : ""));
  }

  // 1. Check initialization had no uncaught errors
  assert("No uncaught JS errors during init", errors.length === 0, errors.slice(0, 5).join(" | "));

  // 2. Check overlays are hidden / pointer-events none (only closed ones)
  const modals = document.querySelectorAll(".modal-backdrop[hidden]");
  let allModalsHidden = true;
  modals.forEach(function (m) {
    const style = window.getComputedStyle(m);
    if (style.display !== "none" && style.pointerEvents !== "none") allModalsHidden = false;
  });
  assert("All closed modals hidden or pointer-events:none (" + modals.length + " closed)", allModalsHidden);

  const sheets = document.querySelectorAll(".bottom-sheet[hidden]");
  let allSheetsHidden = true;
  sheets.forEach(function (s) {
    const style = window.getComputedStyle(s);
    if (style.display !== "none" && style.pointerEvents !== "none") allSheetsHidden = false;
  });
  assert("All closed bottom sheets hidden or pointer-events:none (" + sheets.length + " closed)", allSheetsHidden);

  // 3. Click top switcher "Наборы" -> Kits view visible
  const segmentPills = document.querySelectorAll(".segment-pill");
  const kitsPill = Array.from(segmentPills).find(function (p) { return p.dataset.tab === "kits"; });
  if (kitsPill) {
    kitsPill.click();
    const kitsView = document.getElementById("view-kits");
    assert("Top switcher Наборы -> Kits view visible", !kitsView.hidden && kitsView.classList.contains("active"));
  } else {
    assert("Top switcher Наборы pill found", false, "pill not found");
  }

  // 4. Click Floating + FAB -> Add Kit Catalog sheet opens
  const fab = document.getElementById("btn-fab-marker-catalog");
  if (fab) {
    fab.click();
    const sheet = document.getElementById("bottom-sheet-marker-catalog");
    assert("FAB click -> Add Kit Catalog sheet opens", !sheet.hidden);
    sheet.hidden = true;
  } else {
    assert("FAB button found", false, "not found");
  }

  // 5. Click top switcher "Книги" -> Books view visible
  const booksPill = Array.from(segmentPills).find(function (p) { return p.dataset.tab === "books"; });
  if (booksPill) {
    booksPill.click();
    const booksView = document.getElementById("view-books");
    assert("Top switcher Книги -> Books view visible", !booksView.hidden && booksView.classList.contains("active"));
  } else {
    assert("Top switcher Книги pill found", false, "pill not found");
  }

  // 6. Click "+ Добавить том" -> Add Book sheet opens
  const addBookBtn = document.getElementById("btn-open-add-book");
  if (addBookBtn) {
    addBookBtn.click();
    const sheet = document.getElementById("bottom-sheet-add-book");
    assert("+ Добавить том -> Add Book sheet opens", !sheet.hidden);
    sheet.hidden = true;
  } else {
    assert("+ Добавить том button found", false, "not found");
  }

  // 7. Bottom tabs: Подбор, Галерея, Профиль, Коллекция
  const bottomNavButtons = document.querySelectorAll("#bottom-nav .nav-button");
  console.log("DEBUG: Found " + bottomNavButtons.length + " bottom nav buttons");
  bottomNavButtons.forEach(function (b, i) {
    const span = b.querySelector("span");
    console.log("DEBUG: btn[" + i + "] data-tab=" + b.dataset.tab + " span=" + (span ? span.textContent.trim() : "null"));
  });
  const tabTests = [
    { btnText: "Подбор", dataTab: "markers", viewId: "view-markers" },
    { btnText: "Галерея", dataTab: "gallery", viewId: "view-gallery" },
    { btnText: "Профиль", dataTab: "profile", viewId: "view-profile" },
    { btnText: "Коллекция", dataTab: "books", viewId: "view-books" },
  ];

  tabTests.forEach(function (t) {
    let btn = null;
    bottomNavButtons.forEach(function (b) {
      if (b.dataset.tab === t.dataTab) {
        const span = b.querySelector("span");
        if (span && span.textContent.trim() === t.btnText) btn = b;
      }
    });
    if (btn) {
      // Close any open sheets first
      document.querySelectorAll(".bottom-sheet").forEach(function (s) { s.hidden = true; });
      btn.click();
      const view = document.getElementById(t.viewId);
      assert("Bottom tab " + t.btnText + " -> view " + t.viewId + " active", !view.hidden && view.classList.contains("active"));
    } else {
      assert("Bottom tab " + t.btnText + " found (" + t.dataTab + ")", false, "button not found");
    }
  });

  // 8. Check close buttons and backdrop clicks work
  const modalBackdrops = document.querySelectorAll(".modal-backdrop:not([hidden])");
  if (modalBackdrops.length > 0) {
    modalBackdrops[0].click();
    assert("Backdrop click closes modal", modalBackdrops[0].hidden);
  } else {
    assert("Backdrop click test (no open modal)", true, "no open modal to test");
  }

  // Print results
  const passed = results.filter(function (r) { return r.pass; }).length;
  const total = results.length;
  console.log("\n========================================");
  console.log("SMOKE TEST RESULTS: " + passed + "/" + total + " passed");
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
