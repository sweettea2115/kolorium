(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    document.addEventListener("wheel", function (event) {
      if (!(event.target instanceof Element)) return;
      const filterList = event.target.closest(".brand-filters, .catalog-series-filters, .catalog-mood-filters");
      if (!filterList) return;

      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      const maxScrollLeft = filterList.scrollWidth - filterList.clientWidth;
      const nextScrollLeft = Math.min(maxScrollLeft, Math.max(0, filterList.scrollLeft + delta));
      if (nextScrollLeft === filterList.scrollLeft) return;

      filterList.scrollLeft = nextScrollLeft;
      event.preventDefault();
    }, { passive: false });

    const db = window.KoloriumDB;
    const i18n = window.KoloriumI18n;
    const achievementToast = getEl("achievement-toast");
    const achievementToastQueue = [];
    let achievementToastActive = false;
    let cloudNoticeTimer = null;
    let cloudNoticeDismissed = false;
    function showNextAchievementToast() {
      if (achievementToastActive || !achievementToastQueue.length) return;
      achievementToastActive = true;
      achievementToast.textContent = achievementToastQueue.shift();
      achievementToast.hidden = false;
      window.setTimeout(function () {
        achievementToast.hidden = true;
        achievementToastActive = false;
        showNextAchievementToast();
      }, 4200);
    }
    document.addEventListener("kolorium:achievement-unlocked", function (event) {
      const achievement = db.getAchievements().find(function (item) {
        return item.id === (event.detail && event.detail.id);
      });
      if (!achievement) return;
      achievementToastQueue.push(i18n.t("Достижение открыто") + " · " + i18n.t(achievement.titleKey));
      showNextAchievementToast();
    });
    let state = db.init();
    let activeTab = "books";
    let activeBrand = "All";
    let activeKitBrand = null;
    let activeCatalogSeries = "Все";
    let activeCatalogMood = "Все";
    let currentBookId = null;
    let currentPageNumber = null;
    let swapSymbolIndex = null;
    let selectedProPlan = "30";
    let selectedOnboardingBrands = [];
    let selectedKitSize = 0;
    let kitTitleManuallyEdited = false;
    let editingMarkerId = null;
    let currentSharedPages = [];
    let hasCloudError = false;
    let deskWakeLock = null;
    let scanImage = null;
    let scanPixelCanvas = null;
    let scanLine = null;
    let scanSamples = [];
    let scanPointerStart = null;
    let communityPosts = [];
    let monthlyDigestPosts = null;
    let activeGalleryView = "personal";
    let activeCommunityExtra = "themes";
    let activeCommentPostId = null;
    let communityComposerPhotoDataUrl = "";
    let eyedropperImage = null;
    let pageTimerRunning = false;
    let pageTimerStartedAt = 0;
    let pageTimerBaseSeconds = 0;
    let pageTimerLastSavedSeconds = 0;
    let cloudSyncTimer = null;
    let cloudSyncRunning = false;
    let applyingCloudSave = false;
    let pageTimerInterval = null;
    const scanSymbols = "123456789abcdefghijklmnopqrstuvwxyz".split("").concat(["Ω", "Φ", "Σ", "ϟ", "ø", "Δ", "★", "✦"]);
    const userAvatarPresets = [
      { id: "palette", emoji: "🎨" },
      { id: "marker", emoji: "🖍️" },
      { id: "brush", emoji: "🖌️" },
      { id: "fox", emoji: "🦊" },
      { id: "cat", emoji: "🐈" },
      { id: "star", emoji: "🌟" }
    ];

    function getEl(id) {
      const el = document.getElementById(id);
      if (!el) console.warn("KOLORIUM: missing DOM element #" + id);
      return el;
    }
    function getQs(sel) {
      const el = document.querySelector(sel);
      if (!el) console.warn("KOLORIUM: missing DOM element " + sel);
      return el;
    }

    const elements = {
      headerSubtitle: getEl("header-subtitle"),
      back: getEl("btn-back"),
      booksList: getEl("books-list"),
      bookDetail: getEl("book-detail-view"),
      detailBookCover: getEl("detail-book-cover"),
      bookCoverFile: getEl("book-cover-file"),
      bookCoverFeedback: getEl("book-cover-feedback"),
      pageDetail: getEl("page-detail-view"),
      detailTitle: getEl("detail-book-title"),
      detailProgressLabel: getEl("detail-progress-label"),
      detailProgressBar: getEl("detail-progress-bar"),
      pagesGrid: getEl("pages-grid"),
      pageDetailTitle: getEl("detail-book-title"),
      pageStatus: getEl("page-status-select"),
      pageCodesList: getEl("page-codes-list"),
      seedCodes: getEl("btn-seed-demo-codes"),
      brandFilters: getEl("brand-filters"),
      markerSearch: getEl("marker-search"),
      filterInStock: getEl("filter-instock"),
      markersList: getEl("markers-list"),
      markerCount: getEl("marker-count"),
      markerToolbarFeedback: getEl("marker-toolbar-feedback"),
      booksHeading: getQs("#view-books > .section-heading"),
      addMarkerModal: getEl("modal-add-marker"),
      addMarkerForm: getEl("form-add-marker"),
      customMarkerBrand: getEl("custom-marker-brand"),
      customMarkerCode: getEl("custom-marker-code"),
      customMarkerName: getEl("custom-marker-name"),
      customMarkerColor: getEl("custom-marker-color"),
      customMarkerHex: getEl("custom-marker-hex"),
      customMarkerFeedback: getEl("custom-marker-feedback"),
      modal: getEl("modal-add-book"),
      bookTitleInput: getEl("book-title"),
      catalogSearch: getEl("catalog-search"),
      catalogFilters: getEl("catalog-series-filters"),
      catalogMoodFilters: getEl("catalog-mood-filters"),
      catalogList: getEl("catalog-book-list"),
      catalogFeedback: getEl("catalog-feedback"),
      paywallModal: getEl("modal-pro-paywall"),
      purchaseFeedback: getEl("pro-purchase-feedback"),
      promoFeedback: getEl("promo-feedback"),
      scanModal: getEl("modal-scan-strip"),
      scanFile: getEl("scan-strip-file"),
      scanCanvas: getEl("scan-canvas"),
      scanSquareCount: getEl("scan-square-count"),
      scanRowButton: getEl("btn-sample-scan-row"),
      scanPreview: getEl("scan-swatch-preview"),
      scanFeedback: getEl("scan-feedback"),
      saveScanButton: getEl("btn-save-scan-swatches"),
      publishFeedback: getEl("publish-feedback"),
      addWorkModal: getEl("modal-add-work"),
      workBook: getEl("work-book"),
      workPage: getEl("work-page"),
      workPhoto: getEl("work-photo"),
      workFeedback: getEl("work-feedback"),
      galleryEmpty: getEl("gallery-empty"),
      galleryGrid: getEl("gallery-grid"),
      galleryDoneCount: getEl("gallery-done-count"),
      personalGalleryPanel: getEl("personal-gallery-panel"),
      addWorkButton: getEl("btn-open-add-work"),
      communityFeedPanel: getEl("community-feed-panel"),
      communityFeedList: getEl("community-feed-list"),
      communityFeedFeedback: getEl("community-feed-feedback"),
      communityComposerModal: getEl("modal-community-post"),
      communityComposerForm: getEl("form-community-post"),
      communityAuthor: getEl("community-author-name"),
      communityBook: getEl("community-book"),
      communityPage: getEl("community-page"),
      communityMarkers: getEl("community-markers"),
      communityCaption: getEl("community-caption"),
      communityPhotoFile: getEl("community-photo-file"),
      communityPhotoPreview: getEl("community-photo-preview"),
      communityPostFeedback: getEl("community-post-feedback"),
      postCommentsModal: getEl("modal-post-comments"),
      postCommentsList: getEl("post-comments-list"),
      postCommentForm: getEl("form-post-comment"),
      commentAuthor: getEl("comment-author-name"),
      commentBody: getEl("comment-body"),
      postCommentFeedback: getEl("post-comment-feedback"),
      eyedropperModal: getEl("modal-eyedropper"),
      eyedropperFile: getEl("eyedropper-file"),
      eyedropperCanvas: getEl("eyedropper-canvas"),
      eyedropperSwatch: getEl("eyedropper-swatch"),
      eyedropperHex: getEl("eyedropper-hex"),
      eyedropperTargetBook: getEl("eyedropper-target-book"),
      eyedropperTargetPage: getEl("eyedropper-target-page"),
      eyedropperFeedback: getEl("eyedropper-feedback"),
      eyedropperMatches: getEl("eyedropper-matches"),
      pageTimerDisplay: getEl("page-timer-display"),
      pageTimerButton: getEl("btn-page-timer"),
      pageTimerFeedback: getEl("page-timer-feedback"),
      pageCodeFeedback: getEl("page-code-feedback"),
      importCodeModal: getEl("modal-import-code"),
      importCodeInput: getEl("import-page-code"),
      importCodeFeedback: getEl("import-code-feedback"),
      addSymbolModal: getEl("modal-add-symbol"),
      swapMarkerModal: getEl("modal-swap-marker"),
      symbolInput: getEl("symbol-input"),
      symbolColor: getEl("symbol-color"),
      symbolHex: getEl("symbol-hex"),
      swapMarkerList: getEl("swap-marker-list"),
      resetFeedback: getEl("reset-feedback"),
      checklistInStock: getEl("checklist-in-stock"),
      checklistToBuy: getEl("checklist-to-buy"),
      deskModeButton: getEl("btn-desk-mode"),
      deskModeFeedback: getEl("desk-mode-feedback"),
      backupFile: getEl("backup-file-input"),
      backupFeedback: getEl("backup-feedback"),
      languageSwitcher: getEl("profile-language-switcher"),
      profileAvatar: getEl("profile-avatar"),
      profileAvatarFace: getEl("profile-avatar-face"),
      avatarPickerModal: getEl("modal-avatar-picker"),
      avatarImageFile: getEl("avatar-image-file"),
      avatarUploadButton: getEl("btn-upload-avatar"),
      avatarPickerFeedback: getEl("avatar-picker-feedback"),
      profileAuthorName: getEl("profile-author-name"),
      profileAuthorDisplay: getEl("profile-author-display"),
      saveProfileAuthorName: getEl("btn-save-author-name"),
      profileAuthorFeedback: getEl("profile-author-feedback"),
      profileRankLabel: getEl("profile-rank-label"),
      profileXpLabel: getEl("profile-xp-label"),
      profileLevelProgress: getEl("profile-level-progress"),
      authWelcomeScreen: getEl("auth-welcome-screen"),
      authLanguageSwitcher: getEl("auth-language-switcher"),
      authEmailForm: getEl("auth-email-form"),
      authEmail: getEl("auth-email"),
      authFeedback: getEl("auth-feedback"),
      creativeDaysCount: getEl("creative-days-count"),
      creativeWeekDays: getEl("creative-week-days"),
      creativeRhythmSubtitle: getEl("creative-rhythm-subtitle"),
      weeklyGoalDays: getEl("weekly-goal-days"),
      profileAuthStatus: getEl("profile-auth-status"),
      authSyncButton: getEl("btn-auth-sync"),
      authSignoutButton: getEl("btn-auth-signout"),
      seasonalBadges: getEl("profile-seasonal-badges"),
      seasonalBadgeList: getEl("seasonal-badge-list"),
      themeWeekCard: getEl("theme-week-card"),
      digestPages: getEl("monthly-digest-pages"),
      digestShade: getEl("monthly-digest-shade"),
      communityThemePanel: getEl("community-theme-panel"),
      communityDigestPanel: getEl("community-digest-panel"),
      onboardingModal: getEl("modal-onboarding"),
      onboardingLanguageSwitcher: getEl("onboarding-language-switcher"),
      onboardingStepLanguage: getEl("onboarding-step-language"),
      onboardingStepKits: getEl("onboarding-step-kits"),
      onboardingBrandCards: getEl("onboarding-brand-cards"),
      onboardingFeedback: getEl("onboarding-feedback"),
      addKitModal: getEl("modal-add-kit"),
      kitBrandSelect: getEl("kit-brand-select"),
      kitPackSizes: getEl("kit-pack-sizes"),
      kitBrandShadeCount: getEl("kit-brand-shade-count"),
      kitTitleInput: getEl("kit-title"),
      kitFeedback: getEl("kit-feedback"),
      ownedKitsList: getEl("owned-kits-list"),
      cloudNotice: getEl("cloud-notice"),
      cloudNoticeMessage: getEl("cloud-notice-message"),
      cloudProfileNotice: getEl("cloud-profile-notice"),
      sharedPagesList: getEl("shared-pages-list"),
      segmentBooks: getQs('.segment-pill[data-tab="books"]'),
      segmentMarkers: getQs('.segment-pill[data-tab="kits"]'),
      topSegmentedNav: getQs(".top-segmented-nav"),
      kitsList: getEl("kits-list"),
      kitsBrandFilter: getEl("kits-brand-filter"),
      fabMarkerCatalog: getEl("btn-fab-marker-catalog"),
      bottomSheetMarkerCatalog: getEl("bottom-sheet-marker-catalog"),
      bottomSheetAddBook: getEl("bottom-sheet-add-book"),
      catalogBrandCards: getEl("catalog-brand-cards"),
      markerCatalogSearch: getEl("marker-catalog-search"),
      markerCatalogList: getEl("marker-catalog-list"),
      addBookSeriesPills: getEl("add-book-series-pills"),
      addBookSearch: getEl("add-book-search"),
      addBookCoverGrid: getEl("add-book-cover-grid"),
      addBookCustomBtn: getEl("btn-add-book-custom")
    };

    function localizedBookTitle(book) {
      return i18n.getLocalizedBookTitle(book);
    }

    function localizedHeaderSubtitle() {
      if (currentPageNumber !== null) return i18n.t("Страница") + " " + currentPageNumber;
      if (currentBookId !== null) return i18n.t("Страницы раскраски");
      return i18n.t("Твоя творческая коллекция");
    }

    function renderAvatarFace(container, avatar, fallbackName) {
      container.textContent = "";
      const value = typeof avatar === "string" ? avatar : "";
      if (value.length <= 50000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/i.test(value)) {
        const image = document.createElement("img");
        image.src = value;
        image.alt = "";
        image.draggable = false;
        container.appendChild(image);
        return;
      }
      const preset = userAvatarPresets.find(function (item) { return item.id === value; });
      if (preset) {
        container.textContent = preset.emoji;
        return;
      }
      const initial = Array.from(String(fallbackName || "").trim())[0] || "Х";
      container.textContent = initial.toLocaleUpperCase();
    }

    function renderProfileAvatar() {
      renderAvatarFace(elements.profileAvatarFace, state.userAvatar, state.authorName);
      elements.profileAvatar.setAttribute("aria-label", i18n.t("Изменить аватар"));
      document.querySelectorAll("[data-user-avatar]").forEach(function (button) {
        button.setAttribute("aria-pressed", button.dataset.userAvatar === state.userAvatar ? "true" : "false");
      });
    }

    function renderAuthLanguageSwitcher() {
      const labels = { ru: "RU", en: "EN", fr: "FR", de: "DE", es: "ES" };
      elements.authLanguageSwitcher.innerHTML = "";
      i18n.languages.forEach(function (language) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "auth-language-pill" + (i18n.currentLang === language ? " active" : "");
        button.dataset.language = language;
        button.setAttribute("aria-label", language.toUpperCase());
        button.setAttribute("aria-pressed", i18n.currentLang === language ? "true" : "false");
        button.textContent = labels[language];
        elements.authLanguageSwitcher.appendChild(button);
      });
    }

    function saveUserAvatar(avatar) {
      try {
        state = db.setUserAvatar(avatar);
        renderProfileAvatar();
        elements.avatarPickerFeedback.textContent = "";
        closeModal(elements.avatarPickerModal);
      } catch (error) {
        console.error("Could not save the user avatar.", error);
        elements.avatarPickerFeedback.textContent = i18n.t("Не удалось сохранить аватар.") + " " + error.message;
      }
    }

    function formatTimerClock(seconds) {
      const total = Math.max(0, Math.floor(Number(seconds) || 0));
      const hours = Math.floor(total / 3600);
      const minutes = Math.floor((total % 3600) / 60);
      const remainingSeconds = total % 60;
      return [hours, minutes, remainingSeconds].map(function (value) {
        return String(value).padStart(2, "0");
      }).join(":");
    }

    function getPageTimerSeconds(bookId, pageNumber) {
      const book = state.books.find(function (item) { return item.id === bookId; });
      const page = book && book.pages && book.pages[String(pageNumber)];
      return page && Number.isSafeInteger(page.timeSeconds) ? page.timeSeconds : 0;
    }

    function currentPageElapsedSeconds() {
      return pageTimerBaseSeconds + (pageTimerRunning
        ? Math.floor((Date.now() - pageTimerStartedAt) / 1000)
        : 0);
    }

    function renderPageTimer() {
      elements.pageTimerDisplay.textContent = formatTimerClock(currentPageElapsedSeconds());
      elements.pageTimerButton.textContent = i18n.t(pageTimerRunning ? "Пауза" : "Старт");
      elements.pageTimerButton.setAttribute("aria-pressed", pageTimerRunning ? "true" : "false");
    }

    function persistPageTimer(force, seconds) {
      if (currentBookId === null || currentPageNumber === null) return;
      const elapsed = seconds === undefined ? currentPageElapsedSeconds() : seconds;
      if (!force && elapsed - pageTimerLastSavedSeconds < 5) return;
      try {
        db.setPageTimerSeconds(currentBookId, currentPageNumber, elapsed);
        state = db.getState();
        pageTimerLastSavedSeconds = elapsed;
      } catch (error) {
        console.error("Could not save page timer progress.", error);
        elements.pageTimerFeedback.textContent = i18n.t("Не удалось сохранить время.") + " " + error.message;
      }
    }

    function pausePageTimer() {
      if (!pageTimerRunning) return;
      const elapsed = currentPageElapsedSeconds();
      pageTimerRunning = false;
      if (pageTimerInterval) window.clearInterval(pageTimerInterval);
      pageTimerInterval = null;
      persistPageTimer(true, elapsed);
      pageTimerBaseSeconds = elapsed;
      pageTimerLastSavedSeconds = elapsed;
      renderPageTimer();
    }

    function startPageTimer() {
      if (currentPageNumber === null || currentBookId === null || pageTimerRunning) return;
      pageTimerBaseSeconds = getPageTimerSeconds(currentBookId, currentPageNumber);
      pageTimerLastSavedSeconds = pageTimerBaseSeconds;
      pageTimerStartedAt = Date.now();
      pageTimerRunning = true;
      try {
        if (db.recordNightOwlAction()) {
          state = db.getState();
          renderProfile();
        }
      } catch (error) {
        console.error("Could not save the night-owl activity metric.", error);
      }
      pageTimerInterval = window.setInterval(function () {
        renderPageTimer();
        persistPageTimer(false);
      }, 1000);
      renderPageTimer();
    }

    function initializePageTimer() {
      pageTimerRunning = false;
      if (pageTimerInterval) window.clearInterval(pageTimerInterval);
      pageTimerInterval = null;
      pageTimerBaseSeconds = getPageTimerSeconds(currentBookId, currentPageNumber);
      pageTimerLastSavedSeconds = pageTimerBaseSeconds;
      renderPageTimer();
    }

    function getSavedAuthorName() {
      return state.authorName || "";
    }

    function saveAuthorName(name) {
      const cleanName = db.setAuthorName(name);
      state = db.getState();
      try {
        localStorage.setItem("KOLORIUM_AUTHOR_NAME", cleanName);
      } catch (error) {
        console.warn("Could not save the community author name.", error);
      }
      return cleanName;
    }

    function autoFillTelegramAuthorName() {
      const user = window.Telegram && window.Telegram.WebApp &&
        window.Telegram.WebApp.initDataUnsafe && window.Telegram.WebApp.initDataUnsafe.user;
      const firstName = String(user && user.first_name || "").trim().slice(0, 80);
      if (firstName && (state.authorName === "Художник" || state.authorName === "Artist")) {
        saveAuthorName(firstName);
        elements.profileAuthorName.value = firstName;
      }
    }

    function renderLanguageSwitcher(container) {
      const labels = { ru: "Русский", en: "English", fr: "Français", de: "Deutsch", es: "Español" };
      container.innerHTML = "";
      i18n.languages.forEach(function (language) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "filter-pill language-pill" + (i18n.currentLang === language ? " active" : "");
        button.dataset.language = language;
        button.setAttribute("aria-pressed", i18n.currentLang === language ? "true" : "false");
        button.textContent = labels[language];
        container.appendChild(button);
      });
    }

    function renderKitManager() {
      elements.ownedKitsList.innerHTML = "";
      elements.ownedKitsList.className = "owned-kit-grid";
      const brandKits = Array.isArray(state.kits) ? state.kits : [];
      const legacyBrands = (state.ownedKits || []).filter(function (brand) {
        return !brandKits.some(function (kit) { return kit.brand === brand; });
      });
      if (!brandKits.length && !legacyBrands.length) {
        const empty = document.createElement("p");
        empty.className = "kits-empty";
        empty.textContent = i18n.t("Пока нет наборов. Добавь свой первый!");
        empty.style.gridColumn = "1 / -1";
        elements.ownedKitsList.appendChild(empty);
        return;
      }
      brandKits.forEach(function (kit) {
        const card = document.createElement("article");
        card.className = "owned-kit-card";
        const preview = document.createElement("div");
        preview.className = "kit-cover-preview";
        const img = document.createElement("img");
        img.src = renderKitCoverPreview(kit);
        img.alt = kit.title;
        preview.appendChild(img);
        const label = document.createElement("span");
        label.className = "kit-cover-label";
        label.textContent = kit.title;
        preview.appendChild(label);
        card.appendChild(preview);
        const name = document.createElement("strong");
        name.textContent = kit.title;
        const count = document.createElement("span");
        count.textContent = kit.brand + " · " + i18n.formatSwatchCount(kit.size);
        const actions = document.createElement("div");
        actions.className = "owned-kit-card-actions";
        const viewBtn = document.createElement("button");
        viewBtn.type = "button";
        viewBtn.textContent = "Открыть";
        viewBtn.className = "secondary-button";
        actions.appendChild(viewBtn);
        card.appendChild(name);
        card.appendChild(count);
        card.appendChild(actions);
        elements.ownedKitsList.appendChild(card);
      });
      legacyBrands.forEach(function (brand) {
        const card = document.createElement("article");
        card.className = "owned-kit-card";
        const preview = document.createElement("div");
        preview.className = "kit-cover-preview";
        preview.style.background = "var(--bg-subtle)";
        preview.style.display = "flex";
        preview.style.alignItems = "center";
        preview.style.justifyContent = "center";
        preview.textContent = "🖍️";
        preview.style.fontSize = "24px";
        card.appendChild(preview);
        const name = document.createElement("strong");
        name.textContent = brand;
        const count = document.createElement("span");
        count.textContent = i18n.formatSwatchCount(
          state.markers.filter(function (marker) { return marker.brand === brand; }).length
        );
        card.appendChild(name);
        card.appendChild(count);
        elements.ownedKitsList.appendChild(card);
      });
    }

    function kitBoxFaceColors(kit) {
      const swatches = [];
      (kit.codes || []).slice(0, 6).forEach(function (code) {
        const marker = db.findMarkerByBrandCode(kit.brand, code);
        swatches.push(marker ? marker.hex : "#CCCCCC");
      });
      while (swatches.length < 6) swatches.push("#F5F2EE");
      return swatches;
    }

    function renderKitBoxCover(kit) {
      const colors = kitBoxFaceColors(kit);
      const box = document.createElement("div");
      box.className = "kit-box";
      box.style.setProperty("--c1", colors[0]);
      box.style.setProperty("--c2", colors[1]);
      box.style.setProperty("--c3", colors[2]);
      box.style.setProperty("--c4", colors[3]);
      box.style.setProperty("--c5", colors[4]);
      box.style.setProperty("--c6", colors[5]);
      box.innerHTML =
        '<div class="kit-box-face kit-box-front">' +
        '<div class="kit-box-title">' + escapeHtml(kit.title) + '</div>' +
        '<div class="kit-box-swatch-row">' +
        '<span class="kit-box-swatch" style="background:var(--c1)"></span>' +
        '<span class="kit-box-swatch" style="background:var(--c2)"></span>' +
        '<span class="kit-box-swatch" style="background:var(--c3)"></span>' +
        '<span class="kit-box-swatch" style="background:var(--c4)"></span>' +
        '<span class="kit-box-swatch" style="background:var(--c5)"></span>' +
        '<span class="kit-box-swatch" style="background:var(--c6)"></span>' +
        '</div>' +
        '</div>' +
        '<div class="kit-box-face kit-box-top"></div>' +
        '<div class="kit-box-face kit-box-right"></div>';
      return box;
    }

    function renderKits() {
      elements.kitsList.innerHTML = "";
      const kits = Array.isArray(state.kits) ? state.kits : [];
      const brands = Array.from(new Set(kits.map(function (kit) { return kit.brand; }))).sort();
      if (!kits.length) {
        const empty = document.createElement("p");
        empty.className = "kits-empty";
        empty.textContent = i18n.t("Пока нет наборов. Добавь свой первый!");
        empty.style.gridColumn = "1 / -1";
        elements.kitsList.appendChild(empty);
        return;
      }
      if (activeKitBrand) {
        const brandKits = kits.filter(function (kit) { return kit.brand === activeKitBrand; });
        const back = document.createElement("button");
        back.type = "button";
        back.className = "kits-back-button";
        back.textContent = "‹ " + escapeHtml(activeKitBrand);
        back.addEventListener("click", function () {
          activeKitBrand = null;
          renderKits();
        });
        elements.kitsList.appendChild(back);
        const heading = document.createElement("h2");
        heading.textContent = escapeHtml(activeKitBrand);
        elements.kitsList.appendChild(heading);
        brandKits.forEach(function (kit) {
          const card = document.createElement("article");
          card.className = "kit-card";
          card.appendChild(renderKitBoxCover(kit));
          const info = document.createElement("div");
          info.className = "kit-card-info";
          const title = document.createElement("strong");
          title.textContent = kit.title;
          const count = document.createElement("span");
          count.textContent = kit.codes.length + " цветов";
          info.appendChild(title);
          info.appendChild(count);
          card.appendChild(info);
          elements.kitsList.appendChild(card);
        });
        return;
      }
      elements.kitsBrandFilter.hidden = false;
      brands.forEach(function (brand) {
        const brandKits = kits.filter(function (kit) { return kit.brand === brand; });
        const section = document.createElement("section");
        section.className = "kit-brand-section";
        const brandBtn = document.createElement("button");
        brandBtn.type = "button";
        brandBtn.className = "kit-brand-button";
        brandBtn.textContent = escapeHtml(brand) + " (" + brandKits.length + ")";
        brandBtn.addEventListener("click", function () {
          activeKitBrand = brand;
          renderKits();
        });
        section.appendChild(brandBtn);
        const grid = document.createElement("div");
        grid.className = "kit-box-grid";
        brandKits.forEach(function (kit) {
          grid.appendChild(renderKitBoxCover(kit));
        });
        section.appendChild(grid);
        elements.kitsList.appendChild(section);
      });
    }

    function escapeHtml(text) {
      const div = document.createElement("div");
      div.textContent = text;
      return div.innerHTML;
    }

    function getAvailableKitSizes(brand) {
      return db.getBrandKitOptions(brand).sizes;
    }

    function updateKitTitleSuggestion() {
      if (kitTitleManuallyEdited) return;
      const brand = elements.kitBrandSelect.value;
      elements.kitTitleInput.value = brand && selectedKitSize
        ? brand + " — Набор " + selectedKitSize + " цветов" : "";
    }

    function renderKitPackSizes(preferredSize) {
      const brand = elements.kitBrandSelect.value;
      const options = db.getBrandKitOptions(brand);
      const sizes = options.sizes;
      elements.kitPackSizes.innerHTML = "";
      elements.kitBrandShadeCount.textContent = options.shadeCount + " оттенков в каталоге";
      if (!sizes.length) {
        selectedKitSize = 0;
        elements.kitPackSizes.textContent = "Для этого бренда нет оттенков в каталоге.";
        updateKitTitleSuggestion();
        return;
      }
      selectedKitSize = sizes.indexOf(Number(preferredSize)) !== -1
        ? Number(preferredSize)
        : sizes.indexOf(120) !== -1 ? 120 : sizes[sizes.length - 1];
      sizes.forEach(function (size) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "kit-size-pill";
        button.dataset.kitSize = String(size);
        button.setAttribute("aria-pressed", size === selectedKitSize ? "true" : "false");
        button.textContent = String(size);
        elements.kitPackSizes.appendChild(button);
      });
      // Render kit presets for this brand
      try {
        const presets = (db.getKitPresets && db.getKitPresets()) || [];
        const brandPresets = presets.filter(function (p) { return p.brand === brand; });
        if (brandPresets.length) {
          const sep = document.createElement("div");
          sep.className = "kit-presets-label";
          sep.textContent = "Готовые наборы:";
          elements.kitPackSizes.appendChild(sep);
          brandPresets.forEach(function (preset) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "kit-size-pill kit-preset-pill";
            btn.dataset.kitSize = String(preset.size);
            btn.title = preset.codes.length + " цветов";
            btn.textContent = preset.title;
            btn.setAttribute("aria-pressed", selectedKitSize === preset.size ? "true" : "false");
            btn.addEventListener("click", function () {
              selectedKitSize = preset.size;
              elements.kitTitleInput.value = preset.title;
              kitTitleManuallyEdited = true;
              renderKitPackSizes(selectedKitSize);
            });
            elements.kitPackSizes.appendChild(btn);
          });
        }
      } catch (error) {
        console.warn("Could not render kit presets.", error);
      }
      updateKitTitleSuggestion();
    }

    function renderKitCoverPreview(kit) {
      if (!kit || !kit.codes || !kit.codes.length) return "";
      const swatchSize = 22;
      const gap = 4;
      const cols = 6;
      const rows = Math.ceil(kit.codes.length / cols);
      const pad = 18;
      const width = pad * 2 + cols * swatchSize + (cols - 1) * gap;
      const height = pad * 2 + rows * swatchSize + (rows - 1) * gap + 52;
      const parts = [];
      parts.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '">');
      parts.push('<rect width="100%" height="100%" fill="#F5F2EE" rx="12"/>');
      parts.push('<rect x="' + pad + '" y="' + pad + '" width="' + (width - pad * 2) + '" height="' + (height - pad * 2 - 52) + '" fill="#FFFFFF" stroke="#C97A7E" stroke-width="2" rx="8"/>');
      kit.codes.slice(0, cols * rows).forEach(function (code, i) {
        const marker = db.findMarkerByBrandCode(kit.brand, code);
        const hex = marker ? marker.hex : "#CCCCCC";
        const cx = pad + (i % cols) * (swatchSize + gap) + swatchSize / 2;
        const cy = pad + 10 + Math.floor(i / cols) * (swatchSize + gap) + swatchSize / 2;
        parts.push('<rect x="' + (cx - swatchSize / 2) + '" y="' + (cy - swatchSize / 2) + '" width="' + swatchSize + '" height="' + swatchSize + '" fill="' + hex + '" stroke="#FFFFFF" stroke-width="1" rx="3"/>');
      });
      parts.push('<text x="' + (width / 2) + '" y="' + (height - 24) + '" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="#1F1D1B">' + kit.title + '</text>');
      parts.push('<text x="' + (width / 2) + '" y="' + (height - 8) + '" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" fill="#6B6358">' + kit.brand + " · " + kit.codes.length + " цветов" + '</text>');
      parts.push('</svg>');
      return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(parts.join(""));
    }

    function renderOnboardingBrands() {
      elements.onboardingBrandCards.innerHTML = "";
      state.brands.forEach(function (brand) {
        const card = document.createElement("label");
        card.className = "onboarding-brand-card";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.value = brand;
        checkbox.checked = selectedOnboardingBrands.indexOf(brand) !== -1;
        const name = document.createElement("strong");
        name.textContent = brand;
        const count = document.createElement("span");
        count.textContent = i18n.formatSwatchCount(
          state.markers.filter(function (marker) { return marker.brand === brand; }).length
        );
        card.appendChild(checkbox);
        card.appendChild(name);
        card.appendChild(count);
        elements.onboardingBrandCards.appendChild(card);
      });
    }

    function openOnboarding() {
      selectedOnboardingBrands = Array.isArray(state.ownedKits) ? state.ownedKits.slice() : [];
      renderLanguageSwitcher(elements.onboardingLanguageSwitcher);
      renderOnboardingBrands();
      elements.onboardingFeedback.textContent = "";
      elements.onboardingStepLanguage.hidden = false;
      elements.onboardingStepKits.hidden = true;
      elements.onboardingModal.hidden = false;
    }

    function renderProPricing() {
      document.querySelectorAll("[data-pro-plan]").forEach(function (button) {
        const price = i18n.pricing[i18n.currentLang][button.dataset.proPlan];
        const strong = button.querySelector("strong");
        if (strong && price) strong.textContent = price;
        button.setAttribute("aria-pressed", button.dataset.proPlan === selectedProPlan ? "true" : "false");
        button.classList.toggle("active", button.dataset.proPlan === selectedProPlan);
      });
    }

    function renderCloudNotice() {
      const russian = i18n.currentLang === "ru";
      const message = russian
        ? "Нет связи с облачной библиотекой. В России доступ к зарубежному серверу может ограничиваться — для загрузки или публикации кодов включите привычный способ обхода сети. Ваши книги, маркеры и сканер продолжают работать офлайн."
        : "Cloud server unavailable. Please check your connection and try again.";
      elements.cloudNotice.hidden = !hasCloudError || cloudNoticeDismissed;
      elements.cloudNoticeMessage.textContent = hasCloudError ? message : "";
      elements.cloudProfileNotice.hidden = !hasCloudError || !russian;
      elements.cloudProfileNotice.textContent = hasCloudError && russian ? message : "";
    }

    function dismissCloudNotice() {
      cloudNoticeDismissed = true;
      if (cloudNoticeTimer) window.clearTimeout(cloudNoticeTimer);
      cloudNoticeTimer = null;
      elements.cloudNotice.hidden = true;
    }

    elements.cloudNotice.addEventListener("click", dismissCloudNotice);

    function renderSharedPages(rows) {
      currentSharedPages = Array.isArray(rows) ? rows : [];
      elements.sharedPagesList.innerHTML = "";
      if (!currentSharedPages.length) {
        const empty = document.createElement("p");
        empty.className = "shared-pages-empty";
        empty.textContent = i18n.t("Пока нет общих кодов для этой страницы.");
        elements.sharedPagesList.appendChild(empty);
        return;
      }
      currentSharedPages.forEach(function (row, index) {
        const card = document.createElement("article");
        card.className = "shared-page-card";
        const title = document.createElement("strong");
        title.textContent = String(row.book_title || row.bookTitle || "") + " · " +
          i18n.t("Страница") + " " + String(row.page_number || row.pageNumber || "");
        const codes = Array.isArray(row.color_codes) ? row.color_codes : row.colorCodes;
        const swatches = document.createElement("div");
        swatches.className = "shared-page-swatches";
        (Array.isArray(codes) ? codes : []).forEach(function (code) {
          if (!code || !/^#[0-9a-f]{6}$/i.test(String(code.hex || ""))) return;
          const swatch = document.createElement("span");
          swatch.className = "shared-page-swatch";
          swatch.style.backgroundColor = code.hex;
          swatch.title = String(code.symbol || "") + " " + code.hex;
          swatches.appendChild(swatch);
        });
        const actions = document.createElement("div");
        actions.className = "shared-page-actions";
        const useButton = document.createElement("button");
        useButton.type = "button";
        useButton.className = "secondary-button";
        useButton.dataset.sharedImport = String(index);
        useButton.textContent = i18n.t("Использовать коды");
        const reportButton = document.createElement("button");
        reportButton.type = "button";
        reportButton.className = "text-button";
        reportButton.dataset.sharedReport = String(index);
        reportButton.textContent = i18n.t("Пожаловаться");
        actions.appendChild(useButton);
        actions.appendChild(reportButton);
        card.appendChild(title);
        card.appendChild(swatches);
        card.appendChild(actions);
        elements.sharedPagesList.appendChild(card);
      });
    }

    function openAddKitModal() {
      elements.kitBrandSelect.innerHTML = "";
      const brands = Array.from(new Set(state.markers.filter(function (marker) {
        return String(marker.id || "").indexOf("marker-custom-") !== 0;
      }).map(function (marker) {
        return marker.brand;
      }))).sort(function (left, right) { return left.localeCompare(right); });
      brands.forEach(function (brand) {
        const option = document.createElement("option");
        option.value = brand;
        option.textContent = brand;
        elements.kitBrandSelect.appendChild(option);
      });
      elements.kitBrandSelect.value = brands[0] || "";
      selectedKitSize = 0;
      kitTitleManuallyEdited = false;
      elements.kitTitleInput.value = "";
      elements.kitFeedback.textContent = "";
      renderKitPackSizes();
      elements.addKitModal.hidden = false;
      if (brands.length) elements.kitBrandSelect.focus();
    }

    function doneCount(book) {
      return Object.keys(book.pages || {}).filter(function (page) {
        return book.pages[page] && book.pages[page].status === "done" && /^\d+$/.test(page);
      }).length;
    }

    const coverObserver = "IntersectionObserver" in window
      ? new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          coverObserver.unobserve(entry.target);
          if (entry.target.isConnected && typeof entry.target.loadResolvedCover === "function") {
            entry.target.loadResolvedCover();
          }
        });
      }, { rootMargin: "120px" })
      : null;

    function resolveBookCover(book) {
      if (!book || !book.id) return Promise.resolve("");
      if (typeof book.customCoverDataUrl === "string" &&
          /^data:image\/jpeg;base64,/i.test(book.customCoverDataUrl)) {
        return Promise.resolve(book.customCoverDataUrl);
      }
      if (typeof book.coverUrl === "string" &&
          (/^https?:\/\//i.test(book.coverUrl) || /^data:image\/jpeg;base64,/i.test(book.coverUrl) ||
            /^\.\/assets\/covers\/[A-Za-z0-9_-]+\.jpg$/i.test(book.coverUrl))) {
        return Promise.resolve(book.coverUrl.replace(/^http:\/\//i, "https://"));
      }
      return Promise.resolve("");
    }

    function bookCoverTheme(book) {
      const series = String(book.series || "") + " " + String(book.seriesIntl || "");
      const title = String(book.titleIntl || book.titleRu || book.title || "");
      const pixarSeries = /pixar/i.test(series) && !/disney/i.test(series);
      const pixarTitle = /\btoy story\b|\bmonsters?\s*(?:&|and)\s*(?:cie|co)\b|\bmonstres?\s*&\s*cie\b|\blà-haut\b|\bup\b|\bcoco\b|\bratatouille\b|\bvice-versa\b|\binside out\b|\bcars\b|\bfinding nemo\b|\bincredibles\b|\bwall-?e\b|\belemental\b|\bluca\b|\bsoul\b|\bturning red\b/i.test(title);
      if (pixarSeries || pixarTitle) return "pixar";
      if (/disney|m[eé]chants|princesses|h[aâ]chette/i.test(series)) return "disney";
      if (/pixar/i.test(title)) return "pixar";
      if (/anime|ghibli|miyazaki|naruto|pokemon|zelda|manga/i.test(series)) return "anime";
      if (/movie|tv|cin[eé]ma|marvel|star wars|witcher|harry potter|supernatural/i.test(series)) return "movies";
      return "art";
    }

    function renderBookCover(cover, book, variant) {
      cover.className = "book-cover book-cover--" + bookCoverTheme(book) + (variant ? " " + variant : "");
      cover.style.background = "";
      cover.setAttribute("aria-hidden", "true");
      cover.textContent = "";
      const image = document.createElement("img");
      image.className = "book-cover-image";
      image.alt = "";
      image.loading = "lazy";
      image.onerror = function () {
        image.remove();
        cover.classList.remove("with-image");
      };
      cover.appendChild(image);
      cover.loadResolvedCover = function () {
        resolveBookCover(book).then(function (url) {
          if (!url || !cover.isConnected) return;
          image.onload = function () { cover.classList.add("with-image"); };
          image.src = url;
        });
      };
      const spine = document.createElement("span");
      spine.className = "book-cover-spine";
      const frame = document.createElement("span");
      frame.className = "book-cover-frame";
      const emblem = document.createElement("span");
      emblem.className = "book-cover-emblem";
      const coverIcons = { disney: "🏰", pixar: "✨", movies: "🎬", anime: "🌸", art: "🎨" };
      emblem.textContent = coverIcons[bookCoverTheme(book)] || "✦";
      const title = document.createElement("span");
      title.className = "book-cover-title";
      title.textContent = localizedBookTitle(book);
      const pages = document.createElement("span");
      pages.className = "book-cover-pages";
      const coverTitle = String(book.titleRu || book.titleIntl || book.title || "");
      const volume = coverTitle.match(/(?:том|vol\.?)\s*(\d+)/i);
      pages.textContent = (i18n.currentLang === "ru" ? "Том " : "Vol. ") + (volume ? volume[1] : "1");
      cover.appendChild(spine);
      cover.appendChild(frame);
      cover.appendChild(emblem);
      cover.appendChild(title);
      cover.appendChild(pages);
      if (coverObserver) coverObserver.observe(cover);
      else cover.loadResolvedCover();
    }

    function createBookCover(book, variant) {
      const cover = document.createElement("div");
      renderBookCover(cover, book, variant);
      return cover;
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
            '<div class="book-cover-slot"></div>' +
            '<div class="book-info">' +
              '<h2 class="book-title"></h2>' +
              '<div class="progress-track"><span style="width:' + percentage + '%"></span></div>' +
              '<div class="book-progress-row"><span>' + completed + ' / ' + book.totalPages + ' стр.</span><span>' + percentage + '%</span></div>' +
            '</div>' +
            '<button class="book-open" type="button" data-open-book="' + escapeAttribute(book.id) + '" aria-label="Открыть книгу">›</button>' +
          '</div>';
        card.querySelector(".book-cover-slot").replaceWith(createBookCover(book));
        card.querySelector(".book-title").textContent = localizedBookTitle(book);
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
        const catalogSeries = db.BOOK_CATALOG.find(function (item) { return item.series === name; });
        button.textContent = name === "Все" ? i18n.t(name) :
          (i18n.currentLang === "ru" || !catalogSeries ? name : catalogSeries.seriesIntl);
        elements.catalogFilters.appendChild(button);
      });
    }

    const catalogMoods = [
      "Все", "Классика Disney", "Волшебство Pixar", "Витражи и мозаика",
      "Сериалы и фэнтези", "Аниме", "Хочу раскрасить ♥"
    ];

    function renderCatalogMoodFilters() {
      elements.catalogMoodFilters.innerHTML = "";
      catalogMoods.forEach(function (mood) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "filter-pill" + (activeCatalogMood === mood ? " active" : "");
        button.dataset.catalogMood = mood;
        button.setAttribute("aria-pressed", activeCatalogMood === mood ? "true" : "false");
        button.textContent = i18n.t(mood);
        elements.catalogMoodFilters.appendChild(button);
      });
    }

    function matchesCatalogMood(book, mood) {
      if (mood === "Все") return true;
      if (mood === "Хочу раскрасить ♥") return state.wishlistBookIds.indexOf(book.id) !== -1;
      const description = (book.series + " " + book.titleRu + " " + book.titleIntl).toLocaleLowerCase();
      const patterns = {
        "Классика Disney": /disney|дисне|лило|стич/,
        "Волшебство Pixar": /pixar|пиксар|toy story|истори[яи] игрушек|немо|ratatouille|рататуй|cars|тачки|up\b|вверх/,
        "Витражи и мозаика": /витраж|мозаик|stained|vitraux|mosaic/,
        "Сериалы и фэнтези": /сериал|series|movies|кино|фэнтези|fantasy|harry potter|гарри поттер|wednesday|уэнсдэй/,
        "Аниме": /аниме|anime|naruto|наруто|ghibli|miyazaki|ги[бб]ли|one piece|dragon ball/
      };
      return patterns[mood] ? patterns[mood].test(description) : false;
    }

    function renderCatalog() {
      const query = elements.catalogSearch.value.trim().toLocaleLowerCase("ru");
      const books = db.BOOK_CATALOG.filter(function (book) {
        const titleRu = book.titleRu || book.title || "";
        const titleIntl = book.titleIntl || "";
        return (activeCatalogSeries === "Все" || book.series === activeCatalogSeries) &&
          matchesCatalogMood(book, activeCatalogMood) &&
          (!query || titleRu.toLocaleLowerCase().includes(query) ||
            titleIntl.toLocaleLowerCase().includes(query) ||
            book.series.toLocaleLowerCase().includes(query) ||
            book.seriesIntl.toLocaleLowerCase().includes(query));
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
        row.appendChild(createBookCover(book, "catalog-book-cover"));
        const info = document.createElement("div");
        info.className = "catalog-book-info";
        const title = document.createElement("strong");
        title.textContent = localizedBookTitle(book);
        const series = document.createElement("span");
        series.textContent = (i18n.currentLang === "ru" ? book.series : book.seriesIntl) +
          " · " + book.totalPages + " " + i18n.t("стр.");
        series.setAttribute("aria-label", book.seriesIntl + " · " + book.totalPages + " pages");
        info.appendChild(title);
        info.appendChild(series);
        const button = document.createElement("button");
        button.type = "button";
        button.className = alreadyAdded ? "secondary-button" : "primary-button";
        button.dataset.catalogBook = book.id;
        button.disabled = alreadyAdded;
        button.textContent = alreadyAdded ? "Добавлена" : "Выбрать";
        const wishlistButton = document.createElement("button");
        const wished = state.wishlistBookIds.indexOf(book.id) !== -1;
        wishlistButton.type = "button";
        wishlistButton.className = "catalog-wishlist-toggle";
        wishlistButton.dataset.catalogWishlist = book.id;
        wishlistButton.setAttribute("aria-pressed", wished ? "true" : "false");
        wishlistButton.setAttribute("aria-label", i18n.t(wished
          ? "Убрать из списка желаний" : "Добавить в список желаний"));
        wishlistButton.textContent = "♥";
        row.appendChild(info);
        row.appendChild(button);
        row.appendChild(wishlistButton);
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
      activeCatalogMood = "Все";
      elements.catalogSearch.value = "";
      elements.catalogFeedback.textContent = "";
      getEl("panel-catalog").hidden = false;
      getEl("panel-custom").hidden = true;
      getEl("tab-catalog").classList.add("active");
      getEl("tab-catalog").setAttribute("aria-selected", "true");
      getEl("tab-custom").classList.remove("active");
      getEl("tab-custom").setAttribute("aria-selected", "false");
      renderCatalogFilters();
      renderCatalogMoodFilters();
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
      elements.headerSubtitle.textContent = i18n.t("Страницы раскраски");
      renderBookDetail(book);
    }

    function renderBookDetail(book) {
      elements.detailTitle.textContent = localizedBookTitle(book);
      renderBookCover(elements.detailBookCover, book, "detail-book-cover");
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
        const share = document.createElement("button");
        share.className = "gallery-share";
        share.type = "button";
        share.dataset.shareArtwork = artwork.id;
        share.textContent = i18n.t("Опубликовать в ленту");
        info.appendChild(remove);
        info.appendChild(share);
        card.appendChild(photo);
        card.appendChild(info);
        elements.galleryGrid.appendChild(card);
      });
    }

    function renderCommunityPosts(rows) {
      communityPosts = Array.isArray(rows) ? rows : [];
      renderMonthlyDigest();
      elements.communityFeedList.innerHTML = "";
      if (!communityPosts.length) {
        const empty = document.createElement("p");
        empty.className = "top-markers-empty";
        empty.textContent = i18n.t("Пока нет публикаций. Стань первым!");
        elements.communityFeedList.appendChild(empty);
        return;
      }
      communityPosts.forEach(function (post, index) {
        const card = document.createElement("article");
        card.className = "community-post-card";
        const photoUrl = post.photo_data_url || post.photoDataUrl || post.photo_url || post.image_url || "";
        if (photoUrl) {
          const photo = document.createElement("img");
          photo.className = "community-post-photo";
          photo.src = photoUrl;
          photo.alt = String(post.book_title || post.bookTitle || "Kolorium artwork");
          photo.loading = "lazy";
          card.appendChild(photo);
        }
        const info = document.createElement("div");
        info.className = "community-post-info";
        const heading = document.createElement("div");
        heading.className = "community-post-author";
        const author = document.createElement("strong");
        const authorName = String(post.author_name || post.authorName || i18n.t("Автор"));
        const levelMatch = authorName.match(/\s·\sLv\.\s([1-5])$/);
        author.textContent = levelMatch ? authorName.slice(0, levelMatch.index) : authorName;
        const identity = document.createElement("div");
        identity.className = "community-post-author-identity";
        const avatar = document.createElement("span");
        avatar.className = "community-post-avatar";
        avatar.setAttribute("aria-hidden", "true");
        renderAvatarFace(avatar, post.author_avatar || post.authorAvatar, authorName);
        identity.appendChild(avatar);
        if (levelMatch) {
          const levelBadge = document.createElement("span");
          levelBadge.className = "community-author-level";
          levelBadge.textContent = i18n.t("Ур.") + " " + levelMatch[1];
          identity.appendChild(author);
          identity.appendChild(levelBadge);
        } else {
          identity.appendChild(author);
        }
        heading.appendChild(identity);
        const badge = document.createElement("span");
        badge.className = "community-post-badge";
        badge.textContent = String(post.book_title || post.bookTitle || "") + " · " +
          i18n.t("Страница") + " " + String(post.page_number || post.pageNumber || "");
        heading.appendChild(badge);
        info.appendChild(heading);
        const markersUsed = Array.isArray(post.markers_used) ? post.markers_used
          : Array.isArray(post.markersUsed) ? post.markersUsed
            : typeof (post.markers_used || post.markersUsed) === "string"
              ? String(post.markers_used || post.markersUsed).split(",") : [];
        if (markersUsed.length) {
          const tags = document.createElement("div");
          tags.className = "community-post-markers";
          markersUsed.slice(0, 12).forEach(function (marker) {
            const tag = document.createElement("span");
            tag.textContent = String(marker);
            tags.appendChild(tag);
          });
          info.appendChild(tags);
        }
        const captionText = String(post.caption || "").trim();
        if (captionText) {
          const caption = document.createElement("p");
          caption.className = "community-post-caption";
          caption.textContent = captionText;
          info.appendChild(caption);
        }
        const actions = document.createElement("div");
        actions.className = "community-post-actions";
        const postId = String(post.id === undefined ? "" : post.id);
        const like = document.createElement("button");
        like.type = "button";
        like.dataset.communityLike = String(index);
        like.setAttribute("aria-pressed", postId && window.KoloriumCloud.isCommunityPostLiked(postId) ? "true" : "false");
        like.setAttribute("aria-label", i18n.t("Нравится"));
        like.textContent = "♥ " + String(Number(post.likes_count || post.likesCount || 0));
        like.disabled = !postId;
        const comments = document.createElement("button");
        comments.type = "button";
        comments.dataset.communityComments = String(index);
        comments.setAttribute("aria-label", i18n.t("Комментарии"));
        comments.textContent = "💬 " + String(Number(post.comments_count || post.commentsCount || 0));
        comments.disabled = !postId;
        const report = document.createElement("button");
        report.type = "button";
        report.className = "community-report";
        report.dataset.communityReport = String(index);
        report.setAttribute("aria-label", i18n.t("Пожаловаться"));
        report.textContent = "⚑";
        report.disabled = !postId;
        actions.appendChild(like);
        actions.appendChild(comments);
        actions.appendChild(report);
        info.appendChild(actions);
        const createdAt = post.created_at || post.createdAt;
        if (createdAt) {
          const date = document.createElement("time");
          date.className = "gallery-date";
          date.dateTime = String(createdAt);
          const parsedDate = new Date(createdAt);
          date.textContent = Number.isNaN(parsedDate.getTime())
            ? "" : parsedDate.toLocaleDateString(i18n.currentLang);
          info.appendChild(date);
        }
        card.appendChild(info);
        elements.communityFeedList.appendChild(card);
      });
    }

    function loadCommunityPosts() {
      elements.communityFeedFeedback.textContent = i18n.t("Загрузка ленты…");
      const refreshButton = getEl("btn-refresh-community");
      refreshButton.disabled = true;
      return window.KoloriumCloud.fetchCommunityPosts(25).then(function (rows) {
        renderCommunityPosts(rows);
        elements.communityFeedFeedback.textContent = "";
        window.KoloriumCloud.fetchMonthlyCommunityDigest().then(function (digestRows) {
          monthlyDigestPosts = Array.isArray(digestRows) ? digestRows : [];
          renderMonthlyDigest();
        }).catch(function (error) {
          monthlyDigestPosts = null;
          console.warn("Could not load monthly community digest; using the visible feed.", error);
          renderMonthlyDigest();
        });
      }).catch(function (error) {
        console.error("Could not load community posts.", error);
        elements.communityFeedFeedback.textContent = i18n.t("Не удалось загрузить ленту. Попробуйте обновить.");
        elements.communityFeedList.innerHTML = "";
      }).finally(function () {
        refreshButton.disabled = false;
      });
    }

    function setGalleryView(viewName) {
      activeGalleryView = viewName === "community" ? "community" : "personal";
      const personal = activeGalleryView === "personal";
      getEl("btn-gallery-personal").classList.toggle("active", personal);
      getEl("btn-gallery-personal").setAttribute("aria-selected", personal ? "true" : "false");
      getEl("btn-gallery-community").classList.toggle("active", !personal);
      getEl("btn-gallery-community").setAttribute("aria-selected", personal ? "false" : "true");
      elements.personalGalleryPanel.hidden = !personal;
      elements.communityFeedPanel.hidden = personal;
      elements.addWorkButton.hidden = !personal;
      if (personal) renderGallery();
      else {
        renderCommunityExtras();
        renderCommunityExtraTab();
        return loadCommunityPosts();
      }
      return Promise.resolve();
    }

    function openCommunityComposer(artwork) {
      elements.communityComposerForm.reset();
      elements.communityPostFeedback.textContent = "";
      communityComposerPhotoDataUrl = artwork ? artwork.photoDataUrl : "";
      elements.communityPhotoPreview.hidden = !communityComposerPhotoDataUrl;
      elements.communityPhotoPreview.src = communityComposerPhotoDataUrl || "";
      elements.communityAuthor.value = getSavedAuthorName();
      elements.communityBook.innerHTML = "";
      state.books.forEach(function (book) {
        const option = document.createElement("option");
        option.value = book.id;
        option.textContent = localizedBookTitle(book);
        elements.communityBook.appendChild(option);
      });
      if (artwork) {
        elements.communityBook.value = artwork.bookId;
        elements.communityPage.value = String(artwork.pageNumber);
        const book = state.books.find(function (item) { return item.id === artwork.bookId; });
        const page = book && book.pages && book.pages[String(artwork.pageNumber)];
        const markers = page && Array.isArray(page.colorCodes) ? page.colorCodes.map(function (item) {
          const marker = item.overrideMarkerId && state.markers.find(function (candidate) {
            return candidate.id === item.overrideMarkerId;
          });
          const matched = marker || (findBestMarkers(item.hex, 1)[0] || {}).marker;
          return matched ? matched.brand + " " + matched.code : "";
        }).filter(Boolean) : [];
        elements.communityMarkers.value = Array.from(new Set(markers)).join(", ");
      } else {
        elements.communityPage.value = "";
        elements.communityMarkers.value = "";
        elements.communityCaption.value = "";
      }
      elements.communityComposerModal.hidden = false;
    }

    function readImageFile(file) {
      return new Promise(function (resolve, reject) {
        if (!file || !file.type || file.type.indexOf("image/") !== 0) {
          reject(new TypeError(i18n.t("Выберите файл изображения.")));
          return;
        }
        const reader = new FileReader();
        reader.onerror = function () { reject(new Error(i18n.t("Не удалось прочитать фотографию."))); };
        reader.onload = function () { resolve(String(reader.result || "")); };
        reader.readAsDataURL(file);
      });
    }

    function compressAvatarImage(file) {
      return new Promise(function (resolve, reject) {
        if (!file || !file.type || file.type.indexOf("image/") !== 0) {
          reject(new TypeError(i18n.t("Выберите файл изображения.")));
          return;
        }
        const image = new Image();
        const objectUrl = URL.createObjectURL(file);
        image.onload = function () {
          URL.revokeObjectURL(objectUrl);
          try {
            const side = Math.min(image.naturalWidth, image.naturalHeight);
            if (!side) throw new Error(i18n.t("Не удалось обработать аватар."));
            const canvas = document.createElement("canvas");
            canvas.width = 180;
            canvas.height = 180;
            const context = canvas.getContext("2d");
            if (!context) throw new Error(i18n.t("Не удалось обработать аватар."));
            context.drawImage(
              image,
              (image.naturalWidth - side) / 2,
              (image.naturalHeight - side) / 2,
              side,
              side,
              0,
              0,
              180,
              180
            );
            resolve(canvas.toDataURL("image/jpeg", 0.8));
          } catch (error) {
            reject(error);
          }
        };
        image.onerror = function () {
          URL.revokeObjectURL(objectUrl);
          reject(new Error(i18n.t("Не удалось обработать аватар. Выберите другое изображение.")));
        };
        image.src = objectUrl;
      });
    }

    function openPostComments(post) {
      activeCommentPostId = String(post.id);
      elements.postCommentsModal.hidden = false;
      elements.postCommentsList.textContent = i18n.t("Загрузка комментариев…");
      elements.postCommentFeedback.textContent = "";
      elements.commentAuthor.value = getSavedAuthorName();
      window.KoloriumCloud.fetchPostComments(activeCommentPostId).then(function (rows) {
        elements.postCommentsList.innerHTML = "";
        if (!Array.isArray(rows) || !rows.length) {
          const empty = document.createElement("p");
          empty.className = "post-comments-empty";
          empty.textContent = i18n.t("Комментариев пока нет.");
          elements.postCommentsList.appendChild(empty);
          return;
        }
        rows.forEach(function (row) {
          const comment = document.createElement("article");
          comment.className = "post-comment";
          const author = document.createElement("strong");
          author.textContent = String(row.author_name || row.authorName || i18n.t("Автор"));
          const body = document.createElement("p");
          body.textContent = String(row.body || "");
          comment.appendChild(author);
          comment.appendChild(body);
          elements.postCommentsList.appendChild(comment);
        });
      }).catch(function (error) {
        console.error("Could not load community post comments.", error);
        elements.postCommentsList.textContent = i18n.t("Не удалось загрузить комментарии.");
      });
    }

    function renderWorkBookOptions() {
      elements.workBook.innerHTML = "";
      if (!state.books.length) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = i18n.t("Сначала добавь книгу");
        option.disabled = true;
        option.selected = true;
        elements.workBook.appendChild(option);
        elements.workPage.disabled = true;
        return;
      }
      state.books.forEach(function (book, index) {
        const option = document.createElement("option");
        option.value = book.id;
        option.textContent = localizedBookTitle(book);
        elements.workBook.appendChild(option);
        if (index === 0) option.selected = true;
      });
      elements.workPage.disabled = false;
      updateWorkPageLimit();
    }

    function updateWorkPageLimit() {
      const book = state.books.find(function (item) { return item.id === elements.workBook.value; });
      if (book) elements.workPage.max = String(book.totalPages);
      updateWorkTimerValue();
    }

    function updateWorkTimerValue() {
      const book = state.books.find(function (item) { return item.id === elements.workBook.value; });
      const pageNumber = Number(elements.workPage.value);
      if (!book || !Number.isInteger(pageNumber) || pageNumber < 1) return;
      const seconds = getPageTimerSeconds(book.id, pageNumber);
      getEl("work-time").value = seconds ? i18n.formatTotalTime(seconds) : "";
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

    function compressBookCover(file) {
      return new Promise(function (resolve, reject) {
        if (!file || !file.type || file.type.indexOf("image/") !== 0) {
          reject(new TypeError(i18n.t("Выберите файл изображения.")));
          return;
        }
        const image = new Image();
        const objectUrl = URL.createObjectURL(file);
        image.onload = function () {
          URL.revokeObjectURL(objectUrl);
          if (!image.naturalWidth || !image.naturalHeight) {
            reject(new Error(i18n.t("В выбранном файле не найдено изображение.")));
            return;
          }
          const scale = Math.min(1, 480 / Math.max(image.naturalWidth, image.naturalHeight));
          const width = Math.max(1, Math.round(image.naturalWidth * scale));
          const height = Math.max(1, Math.round(image.naturalHeight * scale));
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext("2d");
          if (!context) {
            reject(new Error(i18n.t("Не удалось обработать фотографию обложки.")));
            return;
          }
          context.fillStyle = "#FFFFFF";
          context.fillRect(0, 0, width, height);
          context.drawImage(image, 0, 0, width, height);
          try {
            resolve(canvas.toDataURL("image/jpeg", 0.82));
          } catch (error) {
            reject(error);
          }
        };
        image.onerror = function () {
          URL.revokeObjectURL(objectUrl);
          reject(new Error(i18n.t("Не удалось обработать фотографию обложки.")));
        };
        image.src = objectUrl;
      });
    }

    async function saveBookCover(file) {
      if (!file || !currentBookId) return;
      const bookId = currentBookId;
      elements.bookCoverFeedback.textContent = "";
      try {
        const dataUrl = await compressBookCover(file);
        const book = db.setBookCustomCover(bookId, dataUrl);
        state = db.getState();
        renderBooks();
        if (currentBookId === bookId) renderBookDetail(book);
        elements.bookCoverFeedback.textContent = i18n.t("Обложка сохранена.");
      } catch (error) {
        console.error("Could not save the selected book cover.", error);
        elements.bookCoverFeedback.textContent = i18n.t("Не удалось сохранить обложку.") + " " + error.message;
      } finally {
        elements.bookCoverFile.value = "";
      }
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
        db.recordScanStripUse();
        state = db.getState();
        elements.scanFeedback.textContent = "Ряд считан. Проверь образцы и добавь их на страницу.";
        renderProfile();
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

    function findBestMarkers(targetHex, limit, inStockOnly) {
      const targetRgb = hexToRgb(targetHex);
      if (!targetRgb) return [];
      const targetLab = rgbToLab(targetRgb.r, targetRgb.g, targetRgb.b);
      const available = state.markers.filter(function (marker) {
        return marker.inStock === true && marker.isDry === false;
      });
      const isFallback = available.length === 0;
      const candidates = inStockOnly ? available : isFallback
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

    function renderEyedropperMatches(hex) {
      elements.eyedropperMatches.innerHTML = "";
      const matches = findBestMarkers(hex, 3, true);
      if (!matches.length) {
        const empty = document.createElement("p");
        empty.className = "top-markers-empty";
        empty.textContent = i18n.t("Нет маркеров в наличии для подбора.");
        elements.eyedropperMatches.appendChild(empty);
        return;
      }
      matches.forEach(function (match) {
        const row = document.createElement("div");
        row.className = "eyedropper-match";
        const swatch = document.createElement("span");
        swatch.className = "eyedropper-match-swatch";
        swatch.style.backgroundColor = match.marker.hex;
        const info = document.createElement("div");
        info.className = "eyedropper-match-info";
        const name = document.createElement("strong");
        name.textContent = match.marker.brand + " " + match.marker.code + " · " +
          i18n.getLocalizedMarkerName(match.marker);
        const distance = document.createElement("span");
        distance.textContent = "ΔE " + match.deltaE.toFixed(1);
        info.appendChild(name);
        info.appendChild(distance);
        const add = document.createElement("button");
        add.type = "button";
        add.dataset.eyedropperAdd = match.marker.id;
        add.textContent = i18n.t("Добавить на страницу");
        row.appendChild(swatch);
        row.appendChild(info);
        row.appendChild(add);
        elements.eyedropperMatches.appendChild(row);
      });
    }

    function openEyedropper() {
      eyedropperImage = null;
      elements.eyedropperFile.value = "";
      elements.eyedropperFeedback.textContent = i18n.t("Загрузи фото, затем нажми на цвет для подбора маркеров.");
      elements.eyedropperSwatch.style.backgroundColor = "";
      elements.eyedropperHex.textContent = "#------";
      elements.eyedropperMatches.innerHTML = "";
      const context = elements.eyedropperCanvas.getContext("2d");
      context.clearRect(0, 0, elements.eyedropperCanvas.width, elements.eyedropperCanvas.height);
      elements.eyedropperTargetBook.innerHTML = "";
      state.books.forEach(function (book) {
        const option = document.createElement("option");
        option.value = book.id;
        option.textContent = localizedBookTitle(book);
        elements.eyedropperTargetBook.appendChild(option);
      });
      if (currentBookId && state.books.some(function (book) { return book.id === currentBookId; })) {
        elements.eyedropperTargetBook.value = currentBookId;
      }
      const selectedBook = state.books.find(function (book) { return book.id === elements.eyedropperTargetBook.value; });
      elements.eyedropperTargetPage.max = selectedBook ? String(selectedBook.totalPages) : "300";
      elements.eyedropperTargetPage.value = currentPageNumber && /^\d+$/.test(currentPageNumber)
        ? currentPageNumber : "1";
      elements.eyedropperModal.hidden = false;
    }

    function loadEyedropperPhoto(file) {
      if (!file || !file.type || file.type.indexOf("image/") !== 0) {
        elements.eyedropperFeedback.textContent = i18n.t("Выберите файл изображения.");
        return;
      }
      const objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.onload = function () {
        URL.revokeObjectURL(objectUrl);
        const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
        elements.eyedropperCanvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        elements.eyedropperCanvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = elements.eyedropperCanvas.getContext("2d");
        if (!context) {
          elements.eyedropperFeedback.textContent = i18n.t("Не удалось подготовить фотографию.");
          return;
        }
        context.drawImage(image, 0, 0, elements.eyedropperCanvas.width, elements.eyedropperCanvas.height);
        eyedropperImage = image;
        elements.eyedropperFeedback.textContent = "";
      };
      image.onerror = function () {
        URL.revokeObjectURL(objectUrl);
        elements.eyedropperFeedback.textContent = i18n.t("Не удалось прочитать фотографию.");
      };
      image.src = objectUrl;
    }

    function sampleEyedropperPhoto(event) {
      if (!eyedropperImage) {
        elements.eyedropperFeedback.textContent = i18n.t("Сначала загрузи фото-образец.");
        return;
      }
      const canvas = elements.eyedropperCanvas;
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(rect.width / canvas.width, rect.height / canvas.height);
      const renderedWidth = canvas.width * scale;
      const renderedHeight = canvas.height * scale;
      const offsetX = (rect.width - renderedWidth) / 2;
      const offsetY = (rect.height - renderedHeight) / 2;
      const x = Math.round((event.clientX - rect.left - offsetX) / scale);
      const y = Math.round((event.clientY - rect.top - offsetY) / scale);
      if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;
      try {
        const context = canvas.getContext("2d");
        const startX = Math.max(0, Math.min(canvas.width - 5, x - 2));
        const startY = Math.max(0, Math.min(canvas.height - 5, y - 2));
        const pixels = context.getImageData(startX, startY, Math.min(5, canvas.width), Math.min(5, canvas.height)).data;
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
        if (!count) throw new Error(i18n.t("Не удалось считать цвет из фотографии."));
        const hex = "#" + [red, green, blue].map(function (value) {
          return Math.round(value / count).toString(16).padStart(2, "0");
        }).join("").toUpperCase();
        elements.eyedropperHex.textContent = hex;
        elements.eyedropperSwatch.style.backgroundColor = hex;
        db.recordEyedropperUse();
        state = db.getState();
        elements.eyedropperFeedback.textContent = "";
        renderEyedropperMatches(hex);
      } catch (error) {
        console.error("Could not sample a reference photo.", error);
        elements.eyedropperFeedback.textContent = i18n.t("Не удалось считать цвет из фотографии.");
      }
    }

    function addEyedropperMarker(markerId) {
      const book = state.books.find(function (item) { return item.id === elements.eyedropperTargetBook.value; });
      const pageNumber = Number(elements.eyedropperTargetPage.value);
      const hex = elements.eyedropperHex.textContent;
      if (!book || !Number.isInteger(pageNumber) || pageNumber < 1 ||
          pageNumber > book.totalPages || !/^#[0-9A-F]{6}$/.test(hex)) {
        elements.eyedropperFeedback.textContent = i18n.t("Выбери книгу и допустимый номер страницы.");
        return;
      }
      const marker = state.markers.find(function (item) { return item.id === markerId; });
      if (!marker || !marker.inStock || marker.isDry) return;
      try {
        const page = book.pages && book.pages[String(pageNumber)];
        const symbolIndex = page && Array.isArray(page.colorCodes) ? page.colorCodes.length : 0;
        const symbol = scanSymbols[symbolIndex % scanSymbols.length];
        db.addPageSymbol(book.id, pageNumber, symbol, hex, marker.id);
        state = db.getState();
        elements.eyedropperFeedback.textContent = i18n.t("Цвет добавлен на страницу.");
        const activeBook = state.books.find(function (item) { return item.id === currentBookId; });
        if (activeBook && currentPageNumber === String(pageNumber) && activeBook.id === book.id) {
          renderPageDetail(activeBook);
        }
        renderProfile();
      } catch (error) {
        console.error("Could not add the eyedropper marker to the page.", error);
        elements.eyedropperFeedback.textContent = i18n.t("Не удалось добавить цвет.") + " " + error.message;
      }
    }

    function openPageDetail(pageNumber) {
      const book = state.books.find(function (item) { return item.id === currentBookId; });
      if (!book) return;
      pausePageTimer();
      currentPageNumber = String(pageNumber);
      initializePageTimer();
      renderSharedPages([]);
      elements.publishFeedback.textContent = "";
      elements.bookDetail.hidden = true;
      elements.booksHeading.hidden = true;
      elements.pageDetail.hidden = false;
      elements.back.hidden = false;
      elements.headerSubtitle.textContent = i18n.t("Страница") + " " + currentPageNumber;
      renderPageDetail(book);
    }

    function renderPageDetail(book) {
      const page = (book.pages && book.pages[currentPageNumber]) || { status: "none", colorCodes: [] };
      const codes = Array.isArray(page.colorCodes) ? page.colorCodes : [];
      const previousPositions = new Map();
      elements.pageCodesList.querySelectorAll(".page-code-row").forEach(function (row) {
        previousPositions.set(row.dataset.codeIndex, row.getBoundingClientRect().top);
      });
      elements.pageDetailTitle.textContent = i18n.t("Страница") + " " + currentPageNumber;
      elements.pageStatus.value = page.status || "none";
      const publishButton = getEl("btn-publish-page");
      publishButton.disabled = Boolean(page.isPublished);
      publishButton.textContent = page.isPublished ? "Страница опубликована" : "Опубликовать в общую базу (+1 к Про)";
      renderPageTimer();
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
          row.querySelector(".matched-name").textContent = i18n.getLocalizedMarkerName(chosen);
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
        getEl("affiliate-marker-link").href = searchUrl;
        getEl("swap-affiliate-link").href = searchUrl;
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
          button.querySelector(".swap-name").textContent = i18n.getLocalizedMarkerName(result.marker);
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
        button.textContent = brand === "All" ? i18n.t("Все") : brand;
        button.setAttribute("aria-pressed", activeBrand === brand ? "true" : "false");
        elements.brandFilters.appendChild(button);
      });
    }

    function renderMarkers() {
      const query = elements.markerSearch.value.trim().toLocaleLowerCase("ru");
      const markers = state.markers.filter(function (marker) {
        const brandMatches = activeBrand === "All" || marker.brand === activeBrand;
        const queryMatches = !query || marker.code.toLocaleLowerCase().includes(query) ||
          marker.name.toLocaleLowerCase().includes(query) ||
          (marker.nameEn && marker.nameEn.toLocaleLowerCase().includes(query));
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
            '<button class="marker-edit-button" type="button" data-marker-edit="' + escapeAttribute(marker.id) + '" aria-label="' + escapeAttribute(i18n.t("Редактировать маркер")) + '" title="' + escapeAttribute(i18n.t("Редактировать маркер")) + '">✏️</button>' +
            '<button class="marker-toggle' + (marker.inStock ? " stock-on" : "") + '" type="button" data-marker-stock="' + escapeAttribute(marker.id) + '" aria-pressed="' + marker.inStock + '"><span>' + (marker.inStock ? "✓" : "+") + '</span>В наличии</button>' +
            '<button class="marker-toggle' + (marker.isDry ? " dry-on" : "") + '" type="button" data-marker-dry="' + escapeAttribute(marker.id) + '" aria-pressed="' + marker.isDry + '"><span>' + (marker.isDry ? "×" : "⌁") + '</span>Засох</button>' +
          '</div>';
        row.querySelector(".marker-code-value").textContent = marker.code;
        row.querySelector(".brand-badge").textContent = marker.brand;
        row.querySelector(".marker-name").textContent = window.KoloriumI18n.getLocalizedMarkerName(marker);
        elements.markersList.appendChild(row);
      });
    }

    function renderAchievements() {
      const achievements = db.getAchievements();
      const unlocked = achievements.filter(function (item) { return item.unlocked; }).length;
      getEl("achievement-progress").textContent = unlocked + " / " + achievements.length;
      const grid = getEl("achievement-grid");
      grid.innerHTML = "";
      achievements.forEach(function (definition) {
        const isUnlocked = definition.unlocked;
        const badge = document.createElement("button");
        badge.type = "button";
        badge.className = "achievement-badge" + (isUnlocked ? " unlocked" : "");
        badge.dataset.achievementId = definition.id;
        const icon = document.createElement("span");
        icon.className = "achievement-icon";
        icon.textContent = isUnlocked ? definition.icon : "🔒";
        const name = document.createElement("strong");
        name.textContent = i18n.t(definition.titleKey);
        const description = document.createElement("span");
        description.textContent = i18n.t(isUnlocked ? "Получено ✓" : "В процессе");
        badge.appendChild(icon);
        badge.appendChild(name);
        badge.appendChild(description);
        grid.appendChild(badge);
      });
    }

    function renderAchievementDetail(achievementId) {
      const achievement = db.getAchievements().find(function (item) { return item.id === achievementId; });
      if (!achievement) return;
      const modal = getEl("modal-achievement-detail");
      const current = achievement.id === "marathon_10h"
        ? Number(achievement.current.toFixed(1)) : achievement.current;
      const percentage = Math.min(100, Math.round(current / achievement.target * 100));
      getEl("achievement-detail-icon").textContent = achievement.icon;
      getEl("achievement-detail-title").textContent = i18n.t(achievement.titleKey);
      getEl("achievement-detail-status").textContent =
        i18n.t(achievement.unlocked ? "Получено ✓" : "В процессе");
      getEl("achievement-detail-description").textContent = i18n.t(achievement.descKey);
      getEl("achievement-detail-xp").textContent =
        i18n.t("Награда") + " · +" + achievement.xp + " XP";
      getEl("achievement-detail-progress-label").textContent = i18n.t("Прогресс");
      getEl("achievement-detail-progress-value").textContent =
        current + " / " + achievement.target;
      const progress = getEl("achievement-detail-progress");
      progress.style.width = percentage + "%";
      progress.parentElement.setAttribute("aria-valuenow", String(percentage));
      modal.hidden = false;
    }

    function renderArtistLevel() {
      const rank = db.getArtistRank();
      elements.profileRankLabel.textContent = i18n.t("Ур.") + " " + rank.level + " • " + i18n.t(rank.titleKey);
      elements.profileXpLabel.textContent = rank.nextLevelXp === null
        ? rank.xp + " XP · " + i18n.t("Максимальный уровень")
        : rank.xp + " XP / " + rank.nextLevelXp + " XP";
      elements.profileLevelProgress.style.width = rank.progress + "%";
      elements.profileLevelProgress.parentElement.setAttribute("aria-valuenow", String(rank.progress));
    }

    function renderTopMarkers() {
      const counts = new Map();
      state.books.forEach(function (book) {
        Object.keys(book.pages || {}).forEach(function (pageNumber) {
          const page = book.pages[pageNumber];
          (page && Array.isArray(page.colorCodes) ? page.colorCodes : []).forEach(function (code) {
            const overridden = code.overrideMarkerId && state.markers.find(function (marker) {
              return marker.id === code.overrideMarkerId;
            });
            const matched = overridden || (findBestMarkers(code.hex, 1)[0] || {}).marker;
            if (!matched) return;
            const current = counts.get(matched.id) || { marker: matched, count: 0 };
            current.count += 1;
            counts.set(matched.id, current);
          });
        });
      });
      const top = Array.from(counts.values()).sort(function (a, b) {
        return b.count - a.count ||
          a.marker.brand.localeCompare(b.marker.brand) ||
          a.marker.code.localeCompare(b.marker.code);
      }).slice(0, 5);
      const list = getEl("top-markers-list");
      list.innerHTML = "";
      if (!top.length) {
        const empty = document.createElement("p");
        empty.className = "top-markers-empty";
        empty.textContent = i18n.t("Ещё нет статистики по маркерам страниц.");
        list.appendChild(empty);
      } else {
        top.forEach(function (item) {
          const row = document.createElement("div");
          row.className = "top-marker-row";
          const swatch = document.createElement("span");
          swatch.className = "top-marker-swatch";
          swatch.style.backgroundColor = item.marker.hex;
          const info = document.createElement("div");
          info.className = "top-marker-info";
          const label = document.createElement("strong");
          label.textContent = item.marker.brand + " " + item.marker.code + " · " +
            i18n.getLocalizedMarkerName(item.marker);
          const count = document.createElement("span");
          count.textContent = i18n.formatUseCount(item.count);
          info.appendChild(label);
          info.appendChild(count);
          row.appendChild(swatch);
          row.appendChild(info);
          list.appendChild(row);
        });
      }
      getEl("total-coloring-time").textContent =
        i18n.formatTotalTime(state.totalTimerSeconds || 0);
    }

    function currentWeekStart() {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
      return date;
    }

    function creativeDateKey(date) {
      return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" +
        String(date.getDate()).padStart(2, "0");
    }

    function renderCreativeRhythm() {
      const dates = Array.from(new Set(state.activeCreativeDates || []));
      const activeDates = new Set(dates);
      const today = new Date();
      const todayKey = creativeDateKey(today);
      const monday = currentWeekStart();
      const labels = ["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"];
      elements.creativeDaysCount.textContent = String(dates.length);
      elements.weeklyGoalDays.value = String(state.weeklyGoalDays || 3);
      elements.creativeWeekDays.innerHTML = "";
      labels.forEach(function (label, index) {
        const date = new Date(monday);
        date.setDate(monday.getDate() + index);
        const key = creativeDateKey(date);
        const day = document.createElement("div");
        day.className = "creative-week-day" + (activeDates.has(key) ? " active" : "") +
          (key === todayKey ? " today" : "");
        day.setAttribute("aria-label", i18n.t(label) + (activeDates.has(key) ? " · " + i18n.t("Творческий день") : ""));
        const dot = document.createElement("span");
        dot.className = "creative-week-dot";
        const name = document.createElement("span");
        name.textContent = i18n.t(label);
        day.appendChild(dot);
        day.appendChild(name);
        elements.creativeWeekDays.appendChild(day);
      });
      elements.creativeRhythmSubtitle.textContent = i18n.t(
        "Цель: {days} творческих дня на этой неделе • Без сгорания серий"
      ).replace("{days}", String(state.weeklyGoalDays || 3));
    }

    function renderProfileAuth() {
      const user = state.authUser;
      elements.profileAuthStatus.textContent = user && user.email
        ? i18n.t("Подключено: ") + user.email
        : i18n.t("Войти, чтобы синхронизировать прогресс между устройствами.");
      elements.authSyncButton.textContent = i18n.t(user ? "Синхронизировать" : "Подключить аккаунт");
      elements.authSignoutButton.hidden = !user;
    }

    function renderSeasonalBadges() {
      const badges = Array.isArray(state.seasonalBadges) ? state.seasonalBadges : [];
      elements.seasonalBadges.hidden = !badges.length;
      elements.seasonalBadgeList.innerHTML = "";
      badges.forEach(function (badgeId) {
        const badge = document.createElement("span");
        badge.className = "seasonal-badge";
        badge.textContent = "✦ " + i18n.t("Знак тематической недели") + " · " +
          badgeId.replace(/^seasonal-/, "");
        elements.seasonalBadgeList.appendChild(badge);
      });
    }

    function renderAuthWelcome() {
      renderAuthLanguageSwitcher();
      elements.authWelcomeScreen.hidden = !!(state.authDismissed || state.authUser);
    }

    function openMarkerForm(markerId) {
      const marker = markerId
        ? state.markers.find(function (item) { return item.id === markerId; })
        : null;
      if (markerId && !marker) throw new RangeError("Маркер не найден: " + markerId);
      editingMarkerId = marker ? marker.id : null;
      elements.customMarkerBrand.innerHTML = "";
      state.brands.forEach(function (brand) {
        const option = document.createElement("option");
        option.value = brand;
        option.textContent = brand;
        elements.customMarkerBrand.appendChild(option);
      });
      elements.customMarkerBrand.value = marker ? marker.brand :
        (activeBrand !== "All" && state.brands.indexOf(activeBrand) !== -1 ? activeBrand : "");
      elements.customMarkerBrand.disabled = !!marker;
      elements.customMarkerCode.value = marker ? marker.code : "";
      elements.customMarkerName.value = marker ? marker.name : "";
      elements.customMarkerColor.value = marker ? marker.hex : "#D9776C";
      elements.customMarkerHex.value = marker ? marker.hex : "#D9776C";
      elements.customMarkerFeedback.textContent = "";
      getEl("modal-add-marker-title").textContent =
        i18n.t(marker ? "Редактировать маркер" : "Добавить маркер");
      getEl("btn-save-marker").textContent =
        i18n.t(marker ? "Сохранить изменения" : "Добавить");
      elements.addMarkerModal.hidden = false;
      elements.customMarkerCode.focus();
    }

    function getCurrentThemeWeek() {
      const monday = currentWeekStart();
      const weekId = creativeDateKey(monday);
      const yearStart = new Date(monday.getFullYear(), 0, 1);
      const weekIndex = Math.floor((monday.getTime() - yearStart.getTime()) / 604800000);
      const themes = [
        "Зимняя магия: 3 уютных сюжета",
        "Портреты любимых героев",
        "Игра света и витражей"
      ];
      const seasonByMonth = {
        ru: ["зима", "зима", "весна", "весна", "весна", "лето", "лето", "лето", "осень", "осень", "осень", "зима"],
        en: ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"],
        fr: ["hiver", "hiver", "printemps", "printemps", "printemps", "été", "été", "été", "automne", "automne", "automne", "hiver"],
        de: ["Winter", "Winter", "Frühling", "Frühling", "Frühling", "Sommer", "Sommer", "Sommer", "Herbst", "Herbst", "Herbst", "Winter"],
        es: ["invierno", "invierno", "primavera", "primavera", "primavera", "verano", "verano", "verano", "otoño", "otoño", "otoño", "invierno"]
      };
      return {
        id: weekId,
        title: themes[((weekIndex % themes.length) + themes.length) % themes.length],
        season: seasonByMonth[i18n.currentLang][monday.getMonth()]
      };
    }

    function renderCommunityExtras() {
      const theme = getCurrentThemeWeek();
      const joined = state.themeWeekJoinedId === theme.id;
      const card = document.createElement("div");
      const badge = document.createElement("span");
      badge.className = "theme-week-seasonal";
      badge.textContent = i18n.t("Сезонная тема") + " · " + theme.season;
      const title = document.createElement("h2");
      title.textContent = i18n.t(theme.title);
      const description = document.createElement("p");
      description.textContent = i18n.t("Твори в своём темпе и делись страницей, когда захочется.");
      const actions = document.createElement("div");
      actions.className = "theme-week-actions";
      const join = document.createElement("button");
      join.type = "button";
      join.className = joined ? "secondary-button" : "primary-button";
      join.dataset.themeWeekJoin = theme.id;
      join.setAttribute("aria-pressed", joined ? "true" : "false");
      join.textContent = i18n.t(joined ? "Вы участвуете" : "Принять участие");
      const participants = document.createElement("span");
      participants.className = "theme-week-participants";
      participants.textContent = (128 + (joined ? 1 : 0)) + " " + i18n.t("участников");
      actions.appendChild(join);
      actions.appendChild(participants);
      card.appendChild(badge);
      card.appendChild(title);
      card.appendChild(description);
      card.appendChild(actions);
      elements.themeWeekCard.innerHTML = "";
      elements.themeWeekCard.appendChild(card);
      renderMonthlyDigest();
    }

    function renderMonthlyDigest() {
      const now = new Date();
      const monthPosts = Array.isArray(monthlyDigestPosts) ? monthlyDigestPosts : communityPosts.filter(function (post) {
        const postedAt = new Date(post.created_at || post.createdAt || "");
        return !Number.isNaN(postedAt.getTime()) && postedAt.getFullYear() === now.getFullYear() &&
          postedAt.getMonth() === now.getMonth();
      });
      const label = monthPosts.length + " " + i18n.t("страниц раскрашено сообществом");
      elements.digestPages.textContent = monthPosts.length
        ? label
        : i18n.t("Пока нет данных за этот месяц.");
      const shadeCounts = {};
      monthPosts.forEach(function (post) {
        const markers = Array.isArray(post.markers_used) ? post.markers_used :
          Array.isArray(post.markersUsed) ? post.markersUsed : [];
        markers.forEach(function (marker) {
          const shade = String(marker || "").trim();
          if (shade) shadeCounts[shade] = (shadeCounts[shade] || 0) + 1;
        });
      });
      const shade = Object.keys(shadeCounts).sort(function (left, right) {
        return shadeCounts[right] - shadeCounts[left];
      })[0];
      elements.digestShade.textContent = i18n.t("Оттенок месяца") + ": " + (shade || "—");
    }

    function renderCommunityExtraTab() {
      const themes = activeCommunityExtra === "themes";
      elements.communityThemePanel.hidden = !themes;
      elements.communityDigestPanel.hidden = themes;
      getEl("btn-community-themes").classList.toggle("active", themes);
      getEl("btn-community-themes").setAttribute("aria-selected", themes ? "true" : "false");
      getEl("btn-community-digest").classList.toggle("active", !themes);
      getEl("btn-community-digest").setAttribute("aria-selected", themes ? "false" : "true");
    }

    function awardCurrentThemeBadge() {
      if (db.awardThemeWeekBadge(getCurrentThemeWeek().id)) {
        state = db.getState();
        renderSeasonalBadges();
      }
    }

    function renderProfile() {
      renderLanguageSwitcher(elements.languageSwitcher);
      renderProfileAvatar();
      renderCreativeRhythm();
      renderProfileAuth();
      renderSeasonalBadges();
      renderAuthWelcome();
      renderKitManager();
      renderCloudNotice();
      renderAchievements();
      renderArtistLevel();
      renderTopMarkers();
      if (document.activeElement !== elements.profileAuthorName) {
        elements.profileAuthorName.value = state.authorName || "";
      }
      elements.profileAuthorDisplay.textContent = state.authorName || i18n.t("Автор");
      getEl("stat-total").textContent = state.markers.length;
      getEl("stat-instock").textContent = state.markers.filter(function (marker) { return marker.inStock; }).length;
      getEl("stat-dry").textContent = state.markers.filter(function (marker) { return marker.isDry; }).length;
      elements.galleryDoneCount.textContent = Array.isArray(state.artworks) ? state.artworks.length : 0;
      const publishedCount = Number(state.publishedPagesCount) || 0;
      const progress = Math.min(100, Math.round(publishedCount / 5 * 100));
      getEl("reward-count").textContent = Math.min(publishedCount, 5) + " / 5";
      getEl("reward-copy").textContent = i18n.formatReward(publishedCount);
      getEl("reward-progress").style.width = progress + "%";
      const proStatus = getEl("pro-status");
      const hasPro = db.hasProAccess();
      const proCardTitle = getEl("profile-pro-title");
      const proCardCopy = getEl("profile-pro-copy");
      const proCardProgress = getEl("profile-pro-progress");
      const proCardProgressTrack = getEl("profile-pro-progress-track");
      const proCardButton = getEl("btn-profile-pro");
      const claimButton = getEl("btn-claim-contribution-pro");
      const claimHint = getEl("reward-claim-hint");
      if (hasPro && state.isLifetimePro) {
        proCardTitle.textContent = i18n.t("Колориум Про • Навсегда ♾️");
        proCardCopy.textContent = "";
        proCardProgress.style.width = "100%";
        proCardProgressTrack.setAttribute("aria-valuenow", "365");
        proCardProgressTrack.hidden = true;
        proCardButton.textContent = i18n.t("Что даёт Про / Продлить");
        proStatus.textContent = i18n.t("Колориум Про • Навсегда ♾️");
      } else if (hasPro && state.proExpiresAt) {
        const expiry = new Date(state.proExpiresAt);
        const remainingDays = Math.max(1, Math.ceil((expiry.getTime() - Date.now()) / 86400000));
        const displayDays = Math.min(365, remainingDays);
        proCardTitle.textContent = i18n.t("Колориум Про • Активен");
        proCardCopy.textContent = i18n.t("Осталось:") + " " + remainingDays + " " + i18n.t("дн.") +
          " · " + i18n.t("Про активен до") + " " + expiry.toLocaleDateString(i18n.currentLang);
        proCardProgress.style.width = Math.min(100, displayDays / 365 * 100) + "%";
        proCardProgressTrack.setAttribute("aria-valuenow", String(displayDays));
        proCardProgressTrack.hidden = false;
        proCardButton.textContent = i18n.t("Что даёт Про / Продлить");
        proStatus.textContent = i18n.t("Про активен до") + " " + expiry.toLocaleDateString(i18n.currentLang);
      } else {
        proCardTitle.textContent = i18n.t("Базовый тариф (до 2 томов)");
        proCardCopy.textContent = Math.min(publishedCount, 5) + " / 5 " + i18n.t("стр. до +30 дн. Про");
        proCardProgress.style.width = progress + "%";
        proCardProgressTrack.setAttribute("aria-valuenow", String(Math.min(publishedCount, 5)));
        proCardProgressTrack.setAttribute("aria-valuemax", "5");
        proCardProgressTrack.hidden = false;
        proCardButton.textContent = i18n.t("Что даёт Про? ⓘ");
        proStatus.textContent = "";
      }
      if (hasPro && !state.isLifetimePro) {
        proCardProgressTrack.setAttribute("aria-valuemax", "365");
      }
      proCardButton.setAttribute("aria-label", proCardButton.textContent);
      const earnedBatches = Math.floor(publishedCount / 5);
      const hasUnclaimedReward = earnedBatches > state.contributionProClaimed;
      claimButton.hidden = hasPro || !hasUnclaimedReward;
      claimHint.hidden = !(hasPro && hasUnclaimedReward);
      claimHint.textContent = hasPro && hasUnclaimedReward
        ? i18n.t("Следующая награда за вклад станет доступна после окончания активного Про.")
        : "";
      if (hasPro) {
        getEl("reward-count").textContent = Math.min(publishedCount, 5) + " / 5";
      }
    }

    function setAuthFeedback(message, isError) {
      elements.authFeedback.textContent = message;
      elements.authFeedback.dataset.error = isError ? "true" : "false";
    }

    async function syncCloudProgress() {
      if (!state.authUser || cloudSyncRunning) return;
      if (cloudSyncTimer) window.clearTimeout(cloudSyncTimer);
      cloudSyncTimer = null;
      cloudSyncRunning = true;
      applyingCloudSave = true;
      try {
        const result = await window.KoloriumCloud.syncUserSave(db);
        state = db.getState();
        renderProfile();
        if (result.direction === "downloaded") {
          renderBooks();
          renderGallery();
          renderBrandFilters();
          renderMarkers();
        }
        elements.profileAuthStatus.textContent = i18n.t("Синхронизация завершена.") +
          " · " + (state.authUser.email || "");
      } catch (error) {
        console.error("Could not sync Kolorium progress.", error);
        elements.profileAuthStatus.textContent = i18n.t("Не удалось синхронизировать данные.") +
          " " + error.message;
      } finally {
        applyingCloudSave = false;
        cloudSyncRunning = false;
      }
    }

    function scheduleCloudSync() {
      if (applyingCloudSave || !state.authUser || !window.KoloriumCloud.hasAuthSession()) return;
      if (cloudSyncTimer) window.clearTimeout(cloudSyncTimer);
      cloudSyncTimer = window.setTimeout(function () {
        cloudSyncTimer = null;
        syncCloudProgress();
      }, 1200);
    }

    async function finishAuthSession(sessionResponse) {
      const user = sessionResponse && sessionResponse.user;
      if (!user || !user.id) throw new Error("The auth provider did not return a user profile.");
      state = db.setAuthUser(user);
      renderAuthWelcome();
      renderProfile();
      setAuthFeedback(i18n.t("Вход выполнен."), false);
      await syncCloudProgress();
    }

    function finishAuthCallback() {
      window.KoloriumCloud.completeOAuthCallback().then(function (sessionResponse) {
        if (sessionResponse) return finishAuthSession(sessionResponse);
        return null;
      }).catch(function (error) {
        console.error("Could not complete the authentication callback.", error);
        setAuthFeedback(i18n.t("Не удалось выполнить вход.") + " " + error.message, true);
      });
    }

    function restoreExistingAuthSession() {
      window.KoloriumCloud.getExistingAuthUser().then(function (sessionResponse) {
        if (!sessionResponse || !sessionResponse.user) return;
        state = db.setAuthUser(sessionResponse.user);
        renderAuthWelcome();
        renderProfile();
        syncCloudProgress();
      }).catch(function (error) {
        console.error("Could not restore the Kolorium auth session.", error);
      });
    }

    function switchTab(tabName) {
      const view = getQs('[data-view="' + tabName + '"]');
      if (!view) return;
      pausePageTimer();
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
      document.querySelectorAll(".segment-pill").forEach(function (button) {
        const active = button.dataset.tab === tabName;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", active ? "true" : "false");
      });
      const isBooks = tabName === "books";
      elements.topSegmentedNav.hidden = !isBooks;
      elements.back.hidden = true;
      elements.booksHeading.hidden = !isBooks;
      elements.headerSubtitle.textContent = i18n.t("Твоя творческая коллекция");
      elements.booksList.hidden = !isBooks;
      elements.bookDetail.hidden = true;
      elements.pageDetail.hidden = true;
      elements.kitsList.hidden = tabName !== "kits";
      elements.kitsBrandFilter.hidden = tabName !== "kits";
      if (tabName === "markers") {
        renderBrandFilters();
        renderMarkers();
      } else if (tabName === "profile") renderProfile();
      else if (tabName === "gallery") setGalleryView(activeGalleryView);
      else if (tabName === "books") renderBooks();
      else if (tabName === "kits") renderKits();
    }

    function closeModal(modal) {
      (modal || elements.modal).hidden = true;
    }

    function openMarkerCatalogSheet() {
      const brands = Array.from(new Set(state.markers.map(function (m) { return m.brand; }))).sort();
      elements.catalogBrandCards.innerHTML = "";
      brands.forEach(function (brand) {
        const brandMarkers = state.markers.filter(function (m) { return m.brand === brand; });
        const card = document.createElement("label");
        card.className = "onboarding-brand-card";
        const input = document.createElement("input");
        input.type = "checkbox";
        input.value = brand;
        input.checked = state.selectedCatalogBrand === brand;
        input.onchange = function () {
          state.selectedCatalogBrand = input.checked ? brand : null;
          renderMarkerCatalogList();
        };
        card.appendChild(input);
        const nameDiv = document.createElement("div");
        nameDiv.className = "brand-card-name";
        const strong = document.createElement("strong");
        strong.textContent = brand;
        const span = document.createElement("span");
        span.textContent = brandMarkers.length + " цветов";
        nameDiv.appendChild(strong);
        nameDiv.appendChild(span);
        card.appendChild(nameDiv);
        const rainbow = document.createElement("div");
        rainbow.className = "rainbow-bar";
        const spectrum = ["#FF6B6B","#FFA94D","#FFD93D","#6BCB77","#4D96FF","#9B5DE5","#F15BB5","#C97A7E"];
        spectrum.forEach(function (color) {
          const seg = document.createElement("div");
          seg.className = "rainbow-segment";
          seg.style.width = (100 / spectrum.length) + "%";
          seg.style.backgroundColor = color;
          rainbow.appendChild(seg);
        });
        card.appendChild(rainbow);
        card.addEventListener("click", function (event) {
          if (event.target.tagName === "INPUT") return;
          input.checked = !input.checked;
          state.selectedCatalogBrand = input.checked ? brand : null;
          renderMarkerCatalogList();
        });
        elements.catalogBrandCards.appendChild(card);
      });
      elements.markerCatalogSearch.value = "";
      renderMarkerCatalogList();
      elements.bottomSheetMarkerCatalog.hidden = false;
    }

    function renderMarkerCatalogList() {
      const brand = state.selectedCatalogBrand || null;
      const query = (elements.markerCatalogSearch.value || "").toLowerCase();
      let markers = state.markers;
      if (brand) markers = markers.filter(function (m) { return m.brand === brand; });
      if (query) markers = markers.filter(function (m) {
        return (m.code + " " + m.name + " " + m.hex).toLowerCase().indexOf(query) !== -1;
      });
      markers.sort(function (a, b) { return String(a.code).localeCompare(String(b.code)); });
      elements.markerCatalogList.innerHTML = "";
      if (!markers.length) {
        elements.markerCatalogList.innerHTML = '<p style="color:var(--text-secondary); text-align:center; padding:20px;">Маркеры не найдены.</p>';
        return;
      }
      markers.slice(0, 200).forEach(function (marker) {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "marker-row";
        row.style.display = "flex";
        row.style.alignItems = "center";
        row.style.gap = "10px";
        row.style.padding = "10px";
        row.style.borderBottom = "1px solid var(--border)";
        row.style.background = "transparent";
        row.style.color = "inherit";
        row.style.cursor = "pointer";
        row.style.width = "100%";
        row.style.textAlign = "left";
        const swatch = document.createElement("span");
        swatch.style.width = "20px";
        swatch.style.height = "20px";
        swatch.style.borderRadius = "5px";
        swatch.style.border = "1px solid rgba(0,0,0,.1)";
        swatch.style.backgroundColor = marker.hex;
        swatch.style.flex = "0 0 auto";
        const info = document.createElement("span");
        info.style.flex = "1";
        info.style.minWidth = "0";
        const code = document.createElement("strong");
        code.textContent = marker.code;
        code.style.display = "block";
        code.style.fontSize = "12px";
        code.style.color = "var(--text-primary)";
        const name = document.createElement("span");
        name.textContent = marker.name;
        name.style.display = "block";
        name.style.fontSize = "10px";
        name.style.color = "var(--text-secondary)";
        name.style.overflow = "hidden";
        name.style.textOverflow = "ellipsis";
        name.style.whiteSpace = "nowrap";
        info.appendChild(code);
        info.appendChild(name);
        const brandTag = document.createElement("span");
        brandTag.textContent = marker.brand;
        brandTag.style.fontSize = "9px";
        brandTag.style.color = "var(--text-secondary)";
        brandTag.style.flex = "0 0 auto";
        row.appendChild(swatch);
        row.appendChild(info);
        row.appendChild(brandTag);
        elements.markerCatalogList.appendChild(row);
      });
      if (markers.length > 200) {
        const more = document.createElement("p");
        more.textContent = "Показано первых 200 из " + markers.length + ". Используй поиск.";
        more.style.color = "var(--text-secondary)";
        more.style.fontSize = "11px";
        more.style.textAlign = "center";
        more.style.padding = "8px";
        elements.markerCatalogList.appendChild(more);
      }
    }

    function openAddBookSheet() {
      const series = Array.from(new Set(state.books.map(function (b) { return b.series || "Без серии"; }))).sort();
      elements.addBookSeriesPills.innerHTML = "";
      const allPill = document.createElement("button");
      allPill.type = "button";
      allPill.className = "series-pill active";
      allPill.textContent = "Все";
      allPill.dataset.series = "";
      allPill.onclick = function () {
        state.selectedBookSeries = "";
        document.querySelectorAll(".series-pill").forEach(function (p) { p.classList.toggle("active", p.dataset.series === ""); });
        renderBookCoverGrid();
      };
      elements.addBookSeriesPills.appendChild(allPill);
      series.forEach(function (s) {
        const pill = document.createElement("button");
        pill.type = "button";
        pill.className = "series-pill";
        pill.textContent = s;
        pill.dataset.series = s;
        pill.onclick = function () {
          state.selectedBookSeries = s;
          document.querySelectorAll(".series-pill").forEach(function (p) { p.classList.toggle("active", p.dataset.series === s); });
          renderBookCoverGrid();
        };
        elements.addBookSeriesPills.appendChild(pill);
      });
      elements.addBookSearch.value = "";
      renderBookCoverGrid();
      elements.bottomSheetAddBook.hidden = false;
    }

    function renderBookCoverGrid() {
      const series = state.selectedBookSeries || "";
      const query = (elements.addBookSearch.value || "").toLowerCase();
      let books = state.books;
      if (series) books = books.filter(function (b) { return (b.series || "") === series; });
      if (query) books = books.filter(function (b) {
        return (b.title || "").toLowerCase().indexOf(query) !== -1;
      });
      books.sort(function (a, b) { return String(a.title || "").localeCompare(String(b.title || "")); });
      elements.addBookCoverGrid.innerHTML = "";
      if (!books.length) {
        elements.addBookCoverGrid.innerHTML = '<p style="color:var(--text-secondary); text-align:center; padding:20px;">Книги не найдены.</p>';
        return;
      }
      books.slice(0, 60).forEach(function (book) {
        const card = document.createElement("article");
        card.className = "book-cover-card";
        const thumb = document.createElement("div");
        thumb.className = "book-cover-thumb";
        if (book.coverUrl) {
          const img = document.createElement("img");
          img.src = book.coverUrl;
          img.alt = "";
          thumb.appendChild(img);
        } else {
          thumb.className += " placeholder";
          thumb.textContent = "📖";
        }
        const info = document.createElement("div");
        info.className = "book-cover-card-info";
        const title = document.createElement("strong");
        title.textContent = book.title || "Без названия";
        const author = document.createElement("span");
        author.textContent = book.author || "Неизвестный автор";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = "Добавить";
        btn.onclick = function () {
          try {
            db.addBook(book.title, book.author || "", book.totalPages || 100);
            state = db.getState();
            renderBooks();
            elements.bottomSheetAddBook.hidden = true;
            elements.addBookFeedback.textContent = "Книга добавлена в библиотеку.";
            setTimeout(function () { elements.addBookFeedback.textContent = ""; }, 2000);
          } catch (error) {
            elements.addBookFeedback.textContent = "Не удалось добавить книгу.";
          }
        };
        info.appendChild(title);
        info.appendChild(author);
        info.appendChild(btn);
        card.appendChild(thumb);
        card.appendChild(info);
        elements.addBookCoverGrid.appendChild(card);
      });
      if (books.length > 60) {
        const more = document.createElement("p");
        more.textContent = "Показано первых 60 из " + books.length + ". Используй поиск.";
        more.style.color = "var(--text-secondary)";
        more.style.fontSize = "11px";
        more.style.textAlign = "center";
        more.style.padding = "8px";
        elements.addBookCoverGrid.appendChild(more);
      }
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
      try {
        db.recordBackupExport();
        state = db.getState();
        renderProfile();
      } catch (error) {
        console.error("Backup was downloaded, but its achievement metric could not be saved.", error);
      }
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
          if (activeGalleryView === "community") renderCommunityPosts(communityPosts);
          else renderGallery();
          if (activeGalleryView === "community") {
            renderCommunityExtras();
            renderCommunityExtraTab();
          }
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
        bookTitle: localizedBookTitle(book),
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

      if (target.id === "btn-auth-google") {
        setAuthFeedback(i18n.t("Вход через Google пока недоступен — воспользуйтесь Яндекс ID, входом по Почте с кодом или Гостевым режимом"), false);
      } else if (target.id === "btn-auth-yandex") {
        if (!window.KoloriumCloud.YANDEX_CLIENT_ID) {
          setAuthFeedback(i18n.t("Яндекс ID пока не настроен. Можно продолжить как гость."), false);
        } else {
          window.location.assign("https://" + "oauth.yandex.ru/authorize?response_type=token&client_id=" +
            encodeURIComponent(window.KoloriumCloud.YANDEX_CLIENT_ID) + "&redirect_uri=" +
            encodeURIComponent(window.KoloriumCloud.AUTH_REDIRECT_URL));
        }
      } else if (target.id === "btn-auth-guest") {
        try {
          state = db.dismissAuthWelcome();
          elements.onboardingModal.hidden = true;
          renderAuthWelcome();
        } catch (error) {
          console.error("Could not save guest mode preference.", error);
          setAuthFeedback(i18n.t("Не удалось выполнить вход.") + " " + error.message, true);
        }
      } else if (target.id === "btn-auth-sync") {
        if (state.authUser) syncCloudProgress();
        else {
          elements.authWelcomeScreen.hidden = false;
          setAuthFeedback("", false);
        }
      } else if (target.id === "btn-auth-signout") {
        try {
          window.KoloriumCloud.clearAuthSession();
          state = db.setAuthUser(null);
          renderProfile();
          renderAuthWelcome();
        } catch (error) {
          console.error("Could not sign out of Kolorium.", error);
          elements.profileAuthStatus.textContent = error.message;
        }
      } else if (target.hasAttribute("data-theme-week-join")) {
        try {
          const joining = target.getAttribute("aria-pressed") !== "true";
          state = db.setThemeWeekParticipation(target.dataset.themeWeekJoin, joining);
          renderCommunityExtras();
          renderProfile();
        } catch (error) {
          console.error("Could not update theme-week participation.", error);
        }
      } else if (target.id === "btn-community-themes" || target.id === "btn-community-digest") {
        activeCommunityExtra = target.id === "btn-community-themes" ? "themes" : "digest";
        renderCommunityExtraTab();
      } else if (target.hasAttribute("data-catalog-mood")) {
        activeCatalogMood = target.dataset.catalogMood;
        activeCatalogSeries = "Все";
        renderCatalogMoodFilters();
        renderCatalogFilters();
        renderCatalog();
      } else if (target.hasAttribute("data-catalog-wishlist")) {
        try {
          db.toggleWishlistBook(target.dataset.catalogWishlist);
          state = db.getState();
          renderCatalogMoodFilters();
          renderCatalog();
        } catch (error) {
          console.error("Could not update the book wishlist.", error);
          elements.catalogFeedback.textContent = error.message;
        }
      } else if (target.hasAttribute("data-achievement-id")) {
        renderAchievementDetail(target.dataset.achievementId);
      } else if (target.id === "btn-open-privacy") {
        getEl("modal-privacy").hidden = false;
      } else if (target.id === "profile-avatar") {
        elements.avatarPickerFeedback.textContent = "";
        renderProfileAvatar();
        elements.avatarPickerModal.hidden = false;
        elements.avatarUploadButton.focus();
      } else if (target.id === "btn-upload-avatar") {
        elements.avatarImageFile.click();
      } else if (target.hasAttribute("data-user-avatar")) {
        saveUserAvatar(target.dataset.userAvatar);
      } else if (target.id === "btn-profile-pro") {
        elements.paywallModal.hidden = false;
        elements.purchaseFeedback.textContent = "";
        elements.promoFeedback.textContent = "";
      } else if (target.id === "btn-claim-contribution-pro") {
        try {
          const result = db.claimContributionPro();
          state = result.state;
          renderProfile();
          if (result.granted) {
            getEl("pro-status").textContent = i18n.t("Награда за вклад получена: +30 дней Про.");
          }
        } catch (error) {
          console.error("Could not claim the contribution Pro reward.", error);
          getEl("reward-claim-hint").hidden = false;
          getEl("reward-claim-hint").textContent = error.message;
        }
      } else if (target.hasAttribute("data-language")) {
        i18n.setLanguage(target.dataset.language);
      } else if (target.id === "btn-save-author-name") {
        elements.profileAuthorFeedback.textContent = "";
        try {
          elements.profileAuthorName.value = saveAuthorName(elements.profileAuthorName.value);
          elements.profileAuthorDisplay.textContent = state.authorName;
          elements.communityAuthor.value = state.authorName;
          elements.commentAuthor.value = state.authorName;
          elements.profileAuthorFeedback.textContent = i18n.t("Имя сохранено.");
        } catch (error) {
          console.error("Could not save the profile author name.", error);
          elements.profileAuthorFeedback.textContent = i18n.t("Введите имя от 1 до 80 символов.");
        }
      } else if (target.matches("[data-tab]")) {
        switchTab(target.dataset.tab);
      } else if (target.matches(".segment-pill")) {
        switchTab(target.dataset.tab);
      } else if (target.id === "btn-fab-marker-catalog") {
        openMarkerCatalogSheet();
      } else if (target.hasAttribute("data-bottom-sheet-close")) {
        target.closest(".bottom-sheet").hidden = true;
      } else if (target.id === "btn-add-book-custom") {
        elements.bottomSheetAddBook.hidden = true;
        elements.modalAddBook.hidden = false;
      } else if (target.hasAttribute("data-gallery-view")) {
        setGalleryView(target.dataset.galleryView);
      } else if (target.id === "btn-refresh-community") {
        loadCommunityPosts();
      } else if (target.id === "btn-open-community-composer") {
        openCommunityComposer(null);
      } else if (target.hasAttribute("data-share-artwork")) {
        const artwork = state.artworks.find(function (item) { return item.id === target.dataset.shareArtwork; });
        if (artwork) openCommunityComposer(artwork);
      } else if (target.hasAttribute("data-community-like")) {
        const post = communityPosts[Number(target.dataset.communityLike)];
        if (!post || post.id === undefined) return;
        const postId = String(post.id);
        const isLiked = window.KoloriumCloud.isCommunityPostLiked(postId);
        const currentLikes = Number(post.likes_count || post.likesCount || 0);
        target.disabled = true;
        window.KoloriumCloud.toggleLikeCommunityPost(postId, Math.max(0, currentLikes + (isLiked ? -1 : 1)))
          .then(function (result) {
            post.likes_count = result.likesCount;
            try {
              db.recordSocialAction();
              state = db.getState();
              renderProfile();
            } catch (error) {
              console.error("Like was saved but the social achievement metric could not be updated.", error);
            }
            renderCommunityPosts(communityPosts);
          })
          .catch(function (error) {
            console.error("Could not toggle community post like.", error);
            elements.communityFeedFeedback.textContent = i18n.t("Не удалось поставить отметку.");
            target.disabled = false;
          });
      } else if (target.hasAttribute("data-community-comments")) {
        const post = communityPosts[Number(target.dataset.communityComments)];
        if (post && post.id !== undefined) openPostComments(post);
      } else if (target.hasAttribute("data-community-report")) {
        const post = communityPosts[Number(target.dataset.communityReport)];
        if (!post || post.id === undefined) return;
        target.disabled = true;
        window.KoloriumCloud.reportCommunityPost(
          post.id,
          Number(post.reports || post.report_count || 0)
        ).then(function () {
          post.reports = Number(post.reports || post.report_count || 0) + 1;
          if (post.reports >= 3) {
            communityPosts = communityPosts.filter(function (item) { return item.id !== post.id; });
            renderCommunityPosts(communityPosts);
          } else {
            target.disabled = false;
          }
          elements.communityFeedFeedback.textContent = i18n.t("Жалоба отправлена. Спасибо за помощь.");
        }).catch(function (error) {
          console.error("Could not report community post.", error);
          elements.communityFeedFeedback.textContent = i18n.t("Не удалось отправить жалобу.");
          target.disabled = false;
        });
      } else if (target.id === "btn-page-timer") {
        elements.pageTimerFeedback.textContent = "";
        if (pageTimerRunning) pausePageTimer();
        else startPageTimer();
      } else if (target.id === "btn-open-eyedropper" || target.id === "btn-open-eyedropper-page") {
        openEyedropper();
      } else if (target.hasAttribute("data-eyedropper-add")) {
        addEyedropperMarker(target.dataset.eyedropperAdd);
      } else if (target.id === "btn-open-onboarding") {
        openOnboarding();
      } else if (target.id === "btn-onboarding-next") {
        elements.onboardingStepLanguage.hidden = true;
        elements.onboardingStepKits.hidden = false;
        renderOnboardingBrands();
      } else if (target.id === "btn-onboarding-back") {
        elements.onboardingStepLanguage.hidden = false;
        elements.onboardingStepKits.hidden = true;
      } else if (target.id === "btn-onboarding-done") {
        selectedOnboardingBrands = Array.from(elements.onboardingBrandCards.querySelectorAll("input:checked"))
          .map(function (input) { return input.value; });
        try {
          state = db.updateOwnedKits(selectedOnboardingBrands, true);
          elements.onboardingModal.hidden = true;
          renderMarkers();
          renderProfile();
        } catch (error) {
          console.error("Could not save onboarding kit selections.", error);
          elements.onboardingFeedback.textContent = i18n.t("Не удалось сохранить набор.") + " " + error.message;
        }
      } else if (target.id === "btn-open-add-kit") {
        openAddKitModal();
      } else if (target.id === "btn-open-add-kit-from-collection") {
        openAddKitModal();
      } else if (target.hasAttribute("data-kit-size")) {
        const selectedSize = Number(target.dataset.kitSize);
        if (getAvailableKitSizes(elements.kitBrandSelect.value).indexOf(selectedSize) !== -1) {
          selectedKitSize = selectedSize;
          renderKitPackSizes(selectedKitSize);
        }
      } else if (target.id === "btn-fetch-shared-codes") {
        const book = state.books.find(function (item) { return item.id === currentBookId; });
        if (!book || currentPageNumber === null) return;
        target.disabled = true;
        window.KoloriumCloud.fetchSharedPages(localizedBookTitle(book), currentPageNumber)
          .then(function (rows) { renderSharedPages(rows); })
          .catch(function (error) {
            console.error("Could not load shared page codes.", error);
            elements.publishFeedback.textContent = i18n.t("Не удалось загрузить общие коды.") + " " + error.message;
          })
          .finally(function () { target.disabled = false; });
      } else if (target.hasAttribute("data-shared-import")) {
        const row = currentSharedPages[Number(target.dataset.sharedImport)];
        const codes = row && (row.color_codes || row.colorCodes);
        if (!Array.isArray(codes)) return;
        try {
          db.importPageCodes(currentBookId, currentPageNumber, codes);
          state = db.getState();
          elements.pageCodeFeedback.textContent = i18n.t("Общие коды добавлены на страницу.");
          const book = state.books.find(function (item) { return item.id === currentBookId; });
          if (book) renderPageDetail(book);
        } catch (error) {
          console.error("Could not import shared page codes.", error);
          elements.pageCodeFeedback.textContent = i18n.t("Не удалось использовать эти коды.") + " " + error.message;
        }
      } else if (target.hasAttribute("data-shared-report")) {
        const row = currentSharedPages[Number(target.dataset.sharedReport)];
        if (!row || row.id === undefined) return;
        window.KoloriumCloud.reportSharedPage(row.id, row.reports || row.report_count || 0)
          .then(function () {
            row.reports = Number(row.reports || row.report_count || 0) + 1;
            elements.pageCodeFeedback.textContent = i18n.t("Жалоба отправлена.");
          })
          .catch(function (error) {
            console.error("Could not report shared page.", error);
            elements.pageCodeFeedback.textContent = i18n.t("Не удалось отправить жалобу.") + " " + error.message;
          });
      } else if (target.matches("[data-home]")) {
        event.preventDefault();
        switchTab("books");
      } else if (target.id === "btn-back") {
        pausePageTimer();
        if (elements.pageDetail.classList.contains("desk-mode")) toggleDeskMode();
        if (currentPageNumber !== null) {
          currentPageNumber = null;
          elements.pageDetail.hidden = true;
          elements.bookDetail.hidden = false;
          elements.headerSubtitle.textContent = i18n.t("Страницы раскраски");
          const book = state.books.find(function (item) { return item.id === currentBookId; });
          if (book) renderBookDetail(book);
        } else {
          currentBookId = null;
          elements.bookDetail.hidden = true;
          elements.pageDetail.hidden = true;
          elements.booksList.hidden = false;
          elements.back.hidden = true;
          elements.booksHeading.hidden = false;
          elements.headerSubtitle.textContent = i18n.t("Твоя творческая коллекция");
          renderBooks();
        }
      } else if (target.id === "btn-open-add-book") {
        openAddBookSheet();
      } else if (target.id === "btn-upload-book-cover") {
        elements.bookCoverFile.click();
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
        openMarkerForm();
      } else if (target.id === "tab-catalog" || target.id === "tab-custom") {
        const catalogActive = target.id === "tab-catalog";
        getEl("panel-catalog").hidden = !catalogActive;
        getEl("panel-custom").hidden = catalogActive;
        getEl("tab-catalog").classList.toggle("active", catalogActive);
        getEl("tab-catalog").setAttribute("aria-selected", catalogActive ? "true" : "false");
        getEl("tab-custom").classList.toggle("active", !catalogActive);
        getEl("tab-custom").setAttribute("aria-selected", catalogActive ? "false" : "true");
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
        elements.workPage.value = "";
        getEl("work-time").value = "";
        if (currentPageNumber !== null && /^\d+$/.test(currentPageNumber) &&
            state.books.some(function (book) { return book.id === currentBookId; })) {
          elements.workBook.value = currentBookId;
          elements.workPage.value = currentPageNumber;
          updateWorkPageLimit();
        }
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
          elements.publishFeedback.textContent = i18n.t(elements.publishFeedback.textContent);
          if (result.epicDaysGranted) {
            elements.publishFeedback.textContent += " · " + i18n.t("Награда за эпическое достижение:") +
              " +" + result.epicDaysGranted + " " + i18n.t("дней Про.");
          }
          const publishedBook = state.books.find(function (item) { return item.id === currentBookId; });
          const publishedPage = publishedBook && publishedBook.pages[currentPageNumber];
          if (publishedBook && publishedPage) {
            window.KoloriumCloud.publishSharedPage(
              localizedBookTitle(publishedBook),
              currentPageNumber,
              publishedPage.colorCodes || []
            ).then(function () {
              elements.publishFeedback.textContent += " · " + i18n.t("Коды отправлены в облако.");
            }).catch(function (error) {
              console.error("Could not publish page to shared cloud catalog.", error);
            });
          }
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
        getEl("modal-page-checklist").hidden = false;
      } else if (target.hasAttribute("data-pro-plan")) {
        selectedProPlan = target.dataset.proPlan;
        renderProPricing();
      } else if (target.id === "btn-pro-purchase") {
        window.KoloriumCloud.openTelegramPayment(selectedProPlan, window.KoloriumCloud.TELEGRAM_INVOICE_URL);
        elements.purchaseFeedback.textContent = i18n.t("Продолжи оформление в Telegram.");
      } else if (target.id === "btn-pro-boosty") {
        window.KoloriumCloud.openBoosty();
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
      } else if (target.hasAttribute("data-marker-edit")) {
        try {
          openMarkerForm(target.dataset.markerEdit);
        } catch (error) {
          console.error("Could not open the marker editor.", error);
          elements.markerToolbarFeedback.textContent = error.message;
        }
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
          if (!state.onboardingDone) openOnboarding();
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
      if (event.target === elements.markerCatalogSearch) renderMarkerCatalogList();
      if (event.target === elements.addBookSearch) renderBookCoverGrid();
      if (event.target === elements.kitTitleInput) kitTitleManuallyEdited = true;
      if (event.target === elements.customMarkerColor) {
        elements.customMarkerHex.value = elements.customMarkerColor.value.toUpperCase();
      }
      if (event.target === elements.customMarkerHex && /^#[0-9a-f]{6}$/i.test(elements.customMarkerHex.value)) {
        elements.customMarkerColor.value = elements.customMarkerHex.value;
      }
    });

    document.addEventListener("change", function (event) {
      if (event.target === elements.filterInStock) renderMarkers();
      if (event.target === elements.kitBrandSelect) renderKitPackSizes(selectedKitSize);
      if (event.target === elements.weeklyGoalDays) {
        try {
          state.weeklyGoalDays = db.setWeeklyGoalDays(Number(elements.weeklyGoalDays.value));
          renderCreativeRhythm();
        } catch (error) {
          console.error("Could not save the weekly creative goal.", error);
          elements.creativeRhythmSubtitle.textContent = error.message;
        }
      }
      if (event.target === elements.workBook) updateWorkPageLimit();
      if (event.target === elements.workPage) updateWorkTimerValue();
      if (event.target === elements.scanFile) loadScanStrip(elements.scanFile.files[0]);
      if (event.target === elements.eyedropperFile) loadEyedropperPhoto(elements.eyedropperFile.files[0]);
      if (event.target === elements.bookCoverFile) saveBookCover(elements.bookCoverFile.files[0]);
      if (event.target === elements.avatarImageFile && elements.avatarImageFile.files[0]) {
        elements.avatarPickerFeedback.textContent = "";
        compressAvatarImage(elements.avatarImageFile.files[0]).then(function (avatar) {
          saveUserAvatar(avatar);
        }).catch(function (error) {
          console.error("Could not process the user avatar image.", error);
          elements.avatarPickerFeedback.textContent = error.message || i18n.t("Не удалось обработать аватар.");
        }).finally(function () {
          elements.avatarImageFile.value = "";
        });
      }
      if (event.target === elements.communityPhotoFile) {
        readImageFile(elements.communityPhotoFile.files[0]).then(function (photoDataUrl) {
          communityComposerPhotoDataUrl = photoDataUrl;
          elements.communityPhotoPreview.src = photoDataUrl;
          elements.communityPhotoPreview.hidden = false;
        }).catch(function (error) {
          console.error("Could not read community artwork photo.", error);
          elements.communityPostFeedback.textContent = error.message;
        });
      }
      if (event.target === elements.eyedropperTargetBook) {
        const targetBook = state.books.find(function (book) { return book.id === elements.eyedropperTargetBook.value; });
        elements.eyedropperTargetPage.max = targetBook ? String(targetBook.totalPages) : "300";
        if (targetBook && Number(elements.eyedropperTargetPage.value) > targetBook.totalPages) {
          elements.eyedropperTargetPage.value = "1";
        }
      }
      if (event.target === elements.backupFile) restoreBackupFile(elements.backupFile.files[0]);
      if (event.target === elements.pageStatus && currentPageNumber !== null) {
        const pageBookBeforeStatusChange = state.books.find(function (item) { return item.id === currentBookId; });
        const pageBeforeStatusChange = pageBookBeforeStatusChange &&
          pageBookBeforeStatusChange.pages[String(currentPageNumber)];
        const previousPageStatus = pageBeforeStatusChange && pageBeforeStatusChange.status;
        db.setPageStatus(currentBookId, currentPageNumber, elements.pageStatus.value);
        state = db.getState();
        if (elements.pageStatus.value === "done" &&
            previousPageStatus !== "done") {
          try {
            if (db.recordNightOwlAction()) state = db.getState();
          } catch (error) {
            console.error("Page status was saved but the night-owl metric could not be updated.", error);
          }
        }
        const book = state.books.find(function (item) { return item.id === currentBookId; });
        if (book) {
          renderPageDetail(book);
          renderBookDetail(book);
        }
        renderBooks();
        renderProfile();
        if (elements.pageStatus.value === "done" && previousPageStatus !== "done") {
          awardCurrentThemeBadge();
        }
      }
      if (event.target === elements.symbolColor) elements.symbolHex.value = elements.symbolColor.value.toUpperCase();
    });

    elements.eyedropperCanvas.addEventListener("click", sampleEyedropperPhoto);

    document.addEventListener("input", function (event) {
      if (event.target === elements.symbolHex && /^#[0-9a-f]{6}$/i.test(elements.symbolHex.value)) {
        elements.symbolColor.value = elements.symbolHex.value;
      }
    });

    elements.authEmailForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (!elements.authEmailForm.reportValidity()) return;
      const sendButton = getEl("btn-auth-send-link");
      sendButton.disabled = true;
      setAuthFeedback("", false);
      try {
        await window.KoloriumCloud.sendEmailMagicLink(elements.authEmail.value);
        setAuthFeedback(i18n.t("Мы отправили ссылку для входа на вашу почту — откройте письмо и нажмите «Sign in»"), false);
      } catch (error) {
        console.error("Could not send the email sign-in link.", error);
        setAuthFeedback(i18n.t("Не удалось выполнить вход.") + " " + error.message, true);
      } finally {
        sendButton.disabled = false;
      }
    });

    getEl("form-add-book").addEventListener("submit", function (event) {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const addedBook = db.addBook(elements.bookTitleInput.value, Number(getEl("book-pages").value));
      state = db.getState();
      form.reset();
      getEl("book-pages").value = "100";
      closeModal(elements.modal);
      renderBooks();
      openBookDetail(addedBook.id);
    });

    elements.addMarkerForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!event.currentTarget.reportValidity()) return;
      try {
        const markerData = {
          code: elements.customMarkerCode.value,
          name: elements.customMarkerName.value,
          hex: elements.customMarkerHex.value
        };
        if (editingMarkerId) db.updateMarker(editingMarkerId, markerData);
        else db.addCustomMarker(Object.assign({ brand: elements.customMarkerBrand.value }, markerData));
        const wasEditing = !!editingMarkerId;
        editingMarkerId = null;
        state = db.getState();
        event.currentTarget.reset();
        elements.customMarkerBrand.disabled = false;
        elements.customMarkerColor.value = "#D9776C";
        elements.customMarkerHex.value = "#D9776C";
        getEl("modal-add-marker-title").textContent = i18n.t("Добавить маркер");
        getEl("btn-save-marker").textContent = i18n.t("Добавить");
        closeModal(elements.addMarkerModal);
        renderBrandFilters();
        renderMarkers();
        renderProfile();
        elements.markerToolbarFeedback.textContent = i18n.t(wasEditing ? "Маркер сохранён." : "Свой маркер добавлен.");
      } catch (error) {
        console.error("Не удалось добавить собственный маркер.", error);
        elements.customMarkerFeedback.textContent = error.message;
      }
    });

    getEl("form-add-kit").addEventListener("submit", function (event) {
      event.preventDefault();
      try {
        const brand = elements.kitBrandSelect.value;
        const title = elements.kitTitleInput.value.trim();
        if (!brand || !selectedKitSize || !title) {
          elements.kitFeedback.textContent = i18n.t("Выбери бренд и размер набора, затем укажи название.");
          return;
        }
        state = db.createBrandKit(brand, selectedKitSize, title);
        closeModal(elements.addKitModal);
        renderMarkers();
        renderProfile();
      } catch (error) {
        console.error("Could not add marker kit.", error);
        elements.kitFeedback.textContent = i18n.t("Не удалось добавить набор.") + " " + error.message;
      }
    });

    getEl("form-pro-promo").addEventListener("submit", async function (event) {
      event.preventDefault();
      const code = getEl("pro-promo-code").value;
      elements.promoFeedback.textContent = "";
      try {
        const result = await window.KoloriumCloud.redeemOneTimePromoCode(code);
        state = result.state;
        elements.promoFeedback.textContent = result.kind === "family"
          ? i18n.t("Семейный доступ активирован навсегда.")
          : i18n.t("Ключ активирован на") + " " + result.planDays + " " + i18n.t("дней Про.");
        renderProfile();
      } catch (error) {
        if (error.code === "PROMO_INVALID") {
          elements.promoFeedback.textContent = i18n.t("Неверный или уже использованный ключ");
        } else if (window.KoloriumCloud.isNetworkIssue(error) && i18n.currentLang === "ru") {
          elements.promoFeedback.textContent = i18n.t("Не удалось связаться с сервером промокодов. Проверьте подключение и попробуйте ещё раз.");
        } else {
          console.error("Could not redeem the promo key.", error);
          elements.promoFeedback.textContent = i18n.t("Не удалось проверить ключ. Попробуйте позже.");
        }
      }
    });

    getEl("form-add-symbol").addEventListener("submit", function (event) {
      event.preventDefault();
      if (!event.currentTarget.reportValidity()) return;
      db.addPageSymbol(currentBookId, currentPageNumber, elements.symbolInput.value, elements.symbolHex.value);
      state = db.getState();
      elements.addSymbolModal.hidden = true;
      const book = state.books.find(function (item) { return item.id === currentBookId; });
      if (book) renderPageDetail(book);
    });

    getEl("form-add-work").addEventListener("submit", async function (event) {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      elements.workFeedback.textContent = "";
      try {
        const photoDataUrl = await compressWorkPhoto(elements.workPhoto.files[0]);
        db.addArtwork({
          bookId: elements.workBook.value,
          pageNumber: Number(elements.workPage.value),
          duration: getEl("work-time").value,
          note: getEl("work-note").value,
          photoDataUrl: photoDataUrl
        });
        state = db.getState();
        awardCurrentThemeBadge();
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

    elements.communityComposerForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const authorName = elements.communityAuthor.value.trim();
      if (!authorName) {
        elements.communityPostFeedback.textContent = i18n.t("Введите имя от 1 до 80 символов.");
        return;
      }
      const authorLevel = db.getArtistRank().level;
      const levelSuffix = " · Lv. " + authorLevel;
      const feedAuthorName = authorName.slice(0, Math.max(1, 80 - levelSuffix.length)) + levelSuffix;
      const book = state.books.find(function (item) { return item.id === elements.communityBook.value; });
      const pageNumber = Number(elements.communityPage.value);
      if (!communityComposerPhotoDataUrl) {
        elements.communityPostFeedback.textContent = i18n.t("Работу можно опубликовать только с фотографией.");
        return;
      }
      if (!book || !Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > book.totalPages) {
        elements.communityPostFeedback.textContent = i18n.t("Выбери книгу и номер страницы.");
        return;
      }
      elements.communityPostFeedback.textContent = "";
      const submit = getEl("btn-submit-community-post");
      submit.disabled = true;
      try {
        saveAuthorName(authorName);
        await window.KoloriumCloud.createCommunityPost({
          authorName: feedAuthorName,
          authorAvatar: state.userAvatar || "",
          bookTitle: localizedBookTitle(book),
          pageNumber: pageNumber,
          markersUsed: elements.communityMarkers.value.split(/[,;]+/).map(function (value) {
            return value.trim();
          }).filter(Boolean),
          caption: elements.communityCaption.value,
          photoDataUrl: communityComposerPhotoDataUrl
        });
        let metricSaved = true;
        try {
          db.recordCommunityPost();
          state = db.getState();
          renderProfile();
        } catch (error) {
          metricSaved = false;
          console.error("Community post was published but its local achievement metric was not saved.", error);
        }
        try {
          awardCurrentThemeBadge();
        } catch (error) {
          console.error("Community post was published but its seasonal badge could not be saved.", error);
        }
        closeModal(elements.communityComposerModal);
        communityComposerPhotoDataUrl = "";
        const refresh = activeGalleryView === "community"
          ? loadCommunityPosts() : setGalleryView("community");
        refresh.then(function () {
          elements.communityFeedFeedback.textContent = i18n.t(metricSaved
            ? "Публикация отправлена в ленту."
            : "Публикация отправлена, но достижение не сохранено.");
        });
      } catch (error) {
        console.error("Could not publish community artwork.", error);
        elements.communityPostFeedback.textContent = i18n.t("Не удалось опубликовать работу.") + " " + error.message;
      } finally {
        submit.disabled = false;
      }
    });

    elements.postCommentForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!activeCommentPostId) return;
      const authorName = elements.commentAuthor.value.trim();
      const body = elements.commentBody.value.trim();
      elements.postCommentFeedback.textContent = "";
      saveAuthorName(authorName);
      const submit = elements.postCommentForm.querySelector('button[type="submit"]');
      submit.disabled = true;
      window.KoloriumCloud.addPostComment(activeCommentPostId, authorName, body).then(function () {
        const comment = document.createElement("article");
        comment.className = "post-comment";
        const author = document.createElement("strong");
        author.textContent = authorName;
        const text = document.createElement("p");
        text.textContent = body;
        comment.appendChild(author);
        comment.appendChild(text);
        const empty = elements.postCommentsList.querySelector(".post-comments-empty");
        if (empty) empty.remove();
        elements.postCommentsList.appendChild(comment);
        elements.commentBody.value = "";
        elements.postCommentFeedback.textContent = i18n.t("Комментарий отправлен.");
        try {
          db.recordSocialAction();
          state = db.getState();
          renderProfile();
        } catch (error) {
          console.error("Comment was sent but the social achievement metric could not be updated.", error);
        }
        const post = communityPosts.find(function (item) { return String(item.id) === activeCommentPostId; });
        if (post) {
          post.comments_count = Number(post.comments_count || post.commentsCount || 0) + 1;
          renderCommunityPosts(communityPosts);
        }
      }).catch(function (error) {
        console.error("Could not add a community post comment.", error);
        elements.postCommentFeedback.textContent = i18n.t("Не удалось отправить комментарий.");
      }).finally(function () {
        submit.disabled = false;
      });
    });

    getEl("form-import-page-code").addEventListener("submit", function (event) {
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
          db.recordScanStripUse();
          state = db.getState();
          renderProfile();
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

    document.addEventListener("kolorium:language-change", function () {
      renderBooks();
      renderBrandFilters();
      renderMarkers();
      renderAuthLanguageSwitcher();
      renderProfile();
      if (activeGalleryView === "community") renderCommunityPosts(communityPosts);
      else renderGallery();
      if (activeGalleryView === "community") {
        renderCommunityExtras();
        renderCommunityExtraTab();
      }
      renderProPricing();
      renderCloudNotice();
      if (!elements.modal.hidden) {
        renderCatalogMoodFilters();
        renderCatalogFilters();
        renderCatalog();
      }
      if (!elements.onboardingModal.hidden) {
        renderLanguageSwitcher(elements.onboardingLanguageSwitcher);
        renderOnboardingBrands();
      }
      if (/^#[0-9A-F]{6}$/.test(elements.eyedropperHex.textContent)) {
        renderEyedropperMatches(elements.eyedropperHex.textContent);
      }
      if (!elements.communityComposerModal.hidden) {
        elements.communityPhotoPreview.alt = i18n.t("Фотография работы");
      }
      if (currentBookId) {
        const book = state.books.find(function (item) { return item.id === currentBookId; });
        if (book && currentPageNumber !== null) renderPageDetail(book);
        else if (book) renderBookDetail(book);
      }
      elements.headerSubtitle.textContent = localizedHeaderSubtitle();
      i18n.applyTranslations();
    });

    document.addEventListener("kolorium:cloud-error", function () {
      hasCloudError = true;
      cloudNoticeDismissed = false;
      if (cloudNoticeTimer) window.clearTimeout(cloudNoticeTimer);
      renderCloudNotice();
      cloudNoticeTimer = window.setTimeout(dismissCloudNotice, 5000);
    });

    document.addEventListener("kolorium:state-changed", scheduleCloudSync);

    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") pausePageTimer();
    });
    window.addEventListener("pagehide", pausePageTimer);

    function initializeTelegramWebApp() {
      const webApp = window.Telegram && window.Telegram.WebApp;
      if (!webApp) return;
      if (typeof webApp.ready === "function") webApp.ready();
      if (typeof webApp.expand === "function") webApp.expand();
      autoFillTelegramAuthorName();
      i18n.refreshFromTelegram();
    }

    try {
      renderBooks();
      renderBrandFilters();
      renderMarkers();
      renderProfile();
      renderGallery();
      switchTab(activeTab);
      renderProPricing();
      initializeTelegramWebApp();
      const telegramScript = getEl("telegram-webapp-sdk");
      if (telegramScript) telegramScript.addEventListener("load", initializeTelegramWebApp, { once: true });
      if (!state.onboardingDone && (!state.authDismissed || state.authUser)) openOnboarding();
      finishAuthCallback();
      restoreExistingAuthSession();
      window.KoloriumCloud.syncRemoteCatalog().then(function () {
        state = db.getState();
        renderBrandFilters();
        renderMarkers();
        renderProfile();
        if (!elements.modal.hidden) {
          renderCatalogMoodFilters();
          renderCatalogFilters();
          renderCatalog();
        }
      });
    } catch (error) {
      console.error("KOLORIUM: initialization failed", error);
    }
    if (window.location.protocol.startsWith("http") && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(function (error) {
        console.error("Не удалось зарегистрировать офлайн-режим Колориум.", error);
      });
    }
  });
})();
