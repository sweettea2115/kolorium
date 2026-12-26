(function () {
  "use strict";

  const PAGE_SIZE_BOOKS = 45;
  const PAGE_SIZE_KITS = 60;
  const db = window.KoloriumDB;
  const i18n = window.KoloriumI18n;

  const state = {
    activeTab: "my",
    activeSegment: "books",
    activeGalleryView: "personal",
    activeCommunityExtra: "themes",
    currentBookId: null,
    currentPageNumber: null,
    editingMarkerId: null,
    pickerScopeOwned: false,
    selectedProPlan: "30",
    communityPosts: [],
    communityCommentCache: Object.create(null),
    communityCommentRequestTokens: Object.create(null),
    monthlyDigestPosts: null,
    activeCommentPostId: null,
    communityComposerPhotoDataUrl: "",
    pageTimerRunning: false,
    pageTimerStartedAt: 0,
    pageTimerBaseSeconds: 0,
    pageTimerLastSavedSeconds: 0,
    cloudSyncTimer: null,
    cloudSyncRunning: false,
    applyingCloudSave: false,
    deskWakeLock: null,
    achievementToastQueue: [],
    achievementToastActive: false,
    cloudNoticeTimer: null,
    cloudNoticeDismissed: false,
    scanImage: null,
    scanPixelCanvas: null,
    scanLine: null,
    scanSamples: [],
    scanPointerStart: null,
    eyedropperImage: null
  };
  let appTourWaitingForAuth = false;
  let domHandlersInitialized = false;

  function getEl(id) { return document.getElementById(id); }

  function $el(selector, root) {
    const r = root || document;
    return r.querySelector(selector);
  }

  function $all(selector, root) {
    const r = root || document;
    return Array.from(r.querySelectorAll(selector));
  }

  function showView(viewId) {
    if (viewId !== "view-picker") {
      const pickerCrosshair = getEl("picker-crosshair");
      if (pickerCrosshair) {
        pickerCrosshair.hidden = true;
        pickerCrosshair.style.display = "none";
      }
    }
    $all("#view-container > section").forEach(function (s) { s.hidden = true; });
    const target = getEl(viewId);
    if (target) target.hidden = false;
  }

  function setActiveTab(tabId) {
    if (tabId !== "my" && state.currentBookId && typeof window.uiBooksCloseDetail === "function") {
      window.uiBooksCloseDetail();
    }
    state.activeTab = tabId;
    $all("#bottom-nav .nav-button").forEach(function (btn) {
      const active = btn.dataset.tab === tabId;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-current", active ? "page" : null);
    });

    const showMy = tabId === "my";
    const showPicker = tabId === "picker";
    const showGallery = tabId === "gallery";
    const showProfile = tabId === "profile";

    getEl("segmented-pill").hidden = !showMy;

    if (showMy) {
      showSegment(state.activeSegment);
    } else if (showPicker) {
      showView("view-picker");
    } else if (showGallery) {
      showView("view-gallery");
      setGalleryView(state.activeGalleryView);
    } else if (showProfile) {
      showView("view-profile");
      renderProfile();
    }
  }

  function showSegment(segment) {
    state.activeSegment = segment;
    $all("#segmented-pill .segment-pill").forEach(function (btn) {
      const active = btn.dataset.tab === segment;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (segment === "books") {
      showView("view-my-books");
      if (typeof window.uiBooksRefresh === "function") window.uiBooksRefresh();
    } else if (segment === "kits") {
      showView("view-my-kits");
      if (typeof window.uiKitsRefresh === "function") window.uiKitsRefresh();
    }
  }

  function setGalleryView(viewId) {
    state.activeGalleryView = viewId;
    $all(".gallery-tab").forEach(function (btn) {
      const active = btn.dataset.galleryView === viewId;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    getEl("community-feed-panel").hidden = viewId !== "community";
    getEl("personal-gallery-panel").hidden = viewId !== "personal";
    if (viewId === "community") {
      renderCommunityFeed();
    } else {
      renderGallery();
    }
  }

  function setCommunityExtra(extraId) {
    state.activeCommunityExtra = extraId;
    $all(".community-extra-tab").forEach(function (btn) {
      const active = btn.dataset.communityExtra === extraId;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    getEl("community-theme-panel").hidden = extraId !== "themes";
    getEl("community-digest-panel").hidden = extraId !== "digest";
  }

  function openModal(id) {
    const el = getEl(id);
    if (el) el.hidden = false;
  }

  function closeModal(id) {
    const el = getEl(id);
    if (el) el.hidden = true;
  }

  function openSheet(id) {
    const el = getEl(id);
    if (el) el.hidden = false;
  }

  function closeSheet(id) {
    const el = getEl(id);
    if (el) el.hidden = true;
  }

  function closeAllOverlays() {
    $all(".modal-backdrop").forEach(function (el) { el.hidden = true; });
    $all(".bottom-sheet").forEach(function (el) { el.hidden = true; });
  }

  function toast(message, type) {
    const el = getEl("cloud-notice-message");
    const toastEl = getEl("cloud-notice");
    if (el) el.textContent = message;
    if (toastEl) {
      toastEl.hidden = false;
      if (state.cloudNoticeTimer) clearTimeout(state.cloudNoticeTimer);
      state.cloudNoticeTimer = setTimeout(function () { toastEl.hidden = true; }, 4000);
    }
  }

  function achievementToast(message) {
    const el = getEl("achievement-toast");
    if (!el) return;
    state.achievementToastQueue.push(message);
    function showNext() {
      if (state.achievementToastActive || !state.achievementToastQueue.length) return;
      state.achievementToastActive = true;
      el.textContent = state.achievementToastQueue.shift();
      el.hidden = false;
      setTimeout(function () {
        el.hidden = true;
        state.achievementToastActive = false;
        showNext();
      }, 4200);
    }
    showNext();
  }

  function hexToRgb(hex) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return m ? { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) } : null;
  }

  function deltaE(c1, c2) {
    const a = hexToRgb(c1), b = hexToRgb(c2);
    if (!a || !b) return 999;
    return Math.sqrt(Math.pow(a.r - b.r, 2) + Math.pow(a.g - b.g, 2) + Math.pow(a.b - b.b, 2));
  }

  function formatTime(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  function getContributedPageCount(data) {
    const pages = new Set((data.artworks || []).map(function (artwork) {
      return String(artwork.bookId) + ":" + String(artwork.pageNumber);
    }));
    return pages.size;
  }

  function ensureContributionProUnlock(data) {
    if (getContributedPageCount(data) >= 10 && !db.hasProAccess()) {
      db.activatePro(null);
    }
  }

  function renderWishlistList(container, markers) {
    if (!container) return;
    container.innerHTML = "";
    if (!markers.length) {
      const empty = document.createElement("p");
      empty.className = "kits-empty";
      empty.textContent = "Нет маркеров для докупки";
      container.appendChild(empty);
      return;
    }
    markers.forEach(function (marker) {
      const item = document.createElement("div");
      item.className = "owned-kit";
      const code = document.createElement("strong");
      code.textContent = marker.code;
      const details = document.createElement("span");
      details.textContent = marker.brand + " · " + marker.name;
      item.appendChild(code);
      item.appendChild(details);
      container.appendChild(item);
    });
  }

  function renderWishlist() {
    const markers = (db.getState().markers || []).filter(function (marker) { return marker.isDry; });
    const countLabel = markers.length + " маркеров требуют замены";
    const profileCount = getEl("wishlist-count");
    const drawerCount = getEl("wishlist-drawer-count");
    if (profileCount) profileCount.textContent = countLabel;
    if (drawerCount) drawerCount.textContent = countLabel;
    renderWishlistList(getEl("owned-kits-list"), markers.slice(0, 6));
    renderWishlistList(getEl("wishlist-drawer-list"), markers);
  }

  function renderCreativeRhythm(data) {
    const activeDates = Array.from(new Set(data.activeCreativeDates || []));
    const total = getEl("creative-days-count");
    const week = getEl("creative-week-days");
    if (total) total.textContent = String(activeDates.length);
    if (week) {
      week.innerHTML = "";
      const monday = new Date();
      monday.setHours(0, 0, 0, 0);
      monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
      const labels = ["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"];
      const today = new Date();
      const todayKey = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") +
        "-" + String(today.getDate()).padStart(2, "0");
      labels.forEach(function (label, index) {
        const day = new Date(monday);
        day.setDate(monday.getDate() + index);
        const key = day.getFullYear() + "-" + String(day.getMonth() + 1).padStart(2, "0") +
          "-" + String(day.getDate()).padStart(2, "0");
        const cell = document.createElement("div");
        cell.className = "creative-week-day" + (activeDates.indexOf(key) !== -1 ? " active" : "") +
          (key === todayKey ? " today" : "");
        cell.setAttribute("aria-label", label);
        const dot = document.createElement("span");
        dot.className = "creative-week-dot";
        const caption = document.createElement("span");
        caption.textContent = label;
        cell.appendChild(dot);
        cell.appendChild(caption);
        week.appendChild(cell);
      });
    }
    const goal = getEl("weekly-goal-days");
    if (goal) goal.value = String(data.weeklyGoalDays || 3);
    const subtitle = getEl("creative-rhythm-subtitle");
    if (subtitle) subtitle.textContent =
      "Цель: " + String(data.weeklyGoalDays || 3) + " творческих дня на этой неделе — без сгорания серий.";
  }

  function populateBookSelect(select, customLabel, customInput, preferredBookId) {
    if (!select) return;
    const data = db.getState();
    select.innerHTML = "";
    data.books.forEach(function (book) {
      const option = document.createElement("option");
      option.value = book.id;
      option.textContent = book.title;
      select.appendChild(option);
    });
    const shelfCatalogIds = new Set(data.books.map(function (book) { return book.catalogId; }).filter(Boolean));
    db.BOOK_CATALOG.slice(0, 50).forEach(function (book) {
      if (shelfCatalogIds.has(book.id)) return;
      const option = document.createElement("option");
      option.value = "catalog:" + book.id;
      option.textContent = book.titleRu || book.titleIntl || "Раскраска";
      select.appendChild(option);
    });
    const customOption = document.createElement("option");
    customOption.value = "__custom__";
    customOption.textContent = "Другая / Указать свою книгу";
    select.appendChild(customOption);

    const preferredValue = preferredBookId && Array.from(select.options).some(function (option) {
      return option.value === preferredBookId;
    }) ? preferredBookId : "";
    if (preferredValue) select.value = preferredValue;
    else if (data.books.length) select.value = data.books[0].id;
    else if (select.options.length > 1) select.selectedIndex = 0;
    else select.value = "__custom__";

    function updateCustomField() {
      const isCustom = select.value === "__custom__";
      if (customLabel) customLabel.hidden = !isCustom;
      if (customInput) {
        customInput.hidden = !isCustom;
        customInput.required = isCustom;
      }
      select.required = !isCustom;
    }
    updateCustomField();
    select.onchange = updateCustomField;
  }

  function resolveBookSelection(select, customInput, pageNumber) {
    const value = select.value;
    if (value === "__custom__") {
      const title = customInput.value.trim();
      if (!title) throw new TypeError("Укажите название своей книги.");
      return db.addBook(title, Math.max(1, pageNumber));
    }
    if (value.indexOf("catalog:") === 0) {
      const catalogId = value.slice("catalog:".length);
      const existing = db.getState().books.find(function (book) { return book.catalogId === catalogId; });
      return existing || db.addCatalogBook(catalogId);
    }
    const book = db.getState().books.find(function (item) { return item.id === value; });
    if (!book) throw new RangeError("Выберите книгу из списка.");
    return book;
  }

  function compressPhotoFile(file) {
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
          const width = image.naturalWidth || image.width;
          const height = image.naturalHeight || image.height;
          if (!width || !height) throw new Error("Не удалось прочитать размеры фотографии.");
          const scale = Math.min(1, 900 / width, 1200 / height);
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(width * scale));
          canvas.height = Math.max(1, Math.round(height * scale));
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Не удалось подготовить фотографию.");
          context.fillStyle = "#FFFFFF";
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.78));
        } catch (error) {
          reject(error);
        }
      };
      image.onerror = function () {
        releaseUrl();
        reject(new Error("Не удалось прочитать фотографию."));
      };
      image.src = objectUrl;
    });
  }

  function compressCommunityPhotoForCloud(photoDataUrl) {
    return new Promise(function (resolve, reject) {
      if (typeof photoDataUrl !== "string" || !/^data:image\/[^;]+;base64,/i.test(photoDataUrl)) {
        reject(new TypeError("Не удалось подготовить фотографию для облачной ленты."));
        return;
      }
      const image = new Image();
      image.onload = function () {
        try {
          const width = image.naturalWidth || image.width;
          const height = image.naturalHeight || image.height;
          if (!width || !height) throw new Error("Не удалось прочитать размеры фотографии.");
          const canvas = document.createElement("canvas");
          let outputWidth = Math.min(800, width);
          let compressed;
          while (true) {
            canvas.width = Math.max(1, Math.round(outputWidth));
            canvas.height = Math.max(1, Math.round(height * canvas.width / width));
            const context = canvas.getContext("2d");
            if (!context) throw new Error("Не удалось подготовить фотографию.");
            context.fillStyle = "#FFFFFF";
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            compressed = canvas.toDataURL("image/jpeg", 0.78);
            if (compressed.length <= 120 * 1024 || outputWidth <= 480) break;
            outputWidth = Math.max(480, outputWidth * 0.85);
          }
          resolve(compressed);
        } catch (error) {
          reject(error);
        }
      };
      image.onerror = function () {
        reject(new Error("Не удалось прочитать фотографию для облачной ленты."));
      };
      image.src = photoDataUrl;
    });
  }

  function renderLanguageSwitcher(container, compact) {
    if (!container || !i18n) return;
    const labels = compact
      ? { ru: "RU", en: "EN", fr: "FR", de: "DE", es: "ES" }
      : { ru: "Русский", en: "English", fr: "Français", de: "Deutsch", es: "Español" };
    container.innerHTML = "";
    i18n.languages.forEach(function (language) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = (compact ? "auth-language-pill" : "filter-pill language-pill") +
        (i18n.currentLang === language ? " active" : "");
      button.dataset.language = language;
      button.setAttribute("aria-pressed", i18n.currentLang === language ? "true" : "false");
      button.textContent = labels[language];
      container.appendChild(button);
    });
  }

  function renderProfile() {
    const data = db.getState();
    const achievements = db.getAchievements();
    const unlocked = data.unlockedAchievements || [];
    const grid = getEl("achievement-grid");
    const progressEl = getEl("achievement-progress");

    renderLanguageSwitcher(getEl("profile-language-switcher"), false);

    if (grid) {
      grid.innerHTML = "";
      achievements.forEach(function (ach) {
        const isUnlocked = unlocked.indexOf(ach.id) !== -1;
        const badge = document.createElement("div");
        badge.className = "achievement-badge" + (isUnlocked ? " unlocked" : " locked");
        badge.innerHTML = `
          <span class="achievement-icon" aria-hidden="true">${ach.icon}</span>
          ${isUnlocked ? "" : '<span class="ach-lock" aria-label="Locked">🔒</span>'}
          <strong style="font-size:9px;line-height:1.25;">${ach.titleKey || ach.id}</strong>
          <span style="color:var(--text-secondary);font-size:8px;line-height:1.3;">${ach.descKey || ""}</span>
        `;
        grid.appendChild(badge);
      });
    }
    if (progressEl) {
      progressEl.textContent = unlocked.length + " / 20";
    }

    // Pro progress is based on unique pages saved to the local gallery.
    const proBtn = getEl("btn-profile-pro");
    const contributedPages = getContributedPageCount(data);
    const proProgress = Math.min(10, contributedPages);
    const progressTrack = getEl("profile-pro-progress-track");
    const progressFill = getEl("profile-pro-progress");
    getEl("profile-pro-copy").textContent =
      "Безлимитное облако работ, расширенные палитры и поддержка развития приложения";
    getEl("profile-pro-contribution").textContent = contributedPages >= 10
      ? "Вклад в базу: 10 / 10 страниц · Kolorium Про открыт"
      : "Вклад в базу: " + proProgress + " / 10 страниц до бесплатного Про";
    progressFill.style.width = (proProgress * 10) + "%";
    progressTrack.setAttribute("aria-valuemax", "10");
    progressTrack.setAttribute("aria-valuenow", String(proProgress));
    progressTrack.hidden = false;
    if (proBtn) {
      proBtn.textContent = db.hasProAccess() ? "Статус Kolorium Про" : "Оформить Kolorium Про";
    }

    // Cloud copy card button text
    const cloudBtn = getEl("btn-auth-sync");
    const authStatus = getEl("profile-auth-status");
    const signOutButton = getEl("btn-auth-signout");
    if (cloudBtn) {
      cloudBtn.textContent = data.authUser ? "Синхронизировать" : "Войти / Синхронизировать";
    }
    if (authStatus) {
      authStatus.textContent = data.authUser
        ? (data.authUser.email || "Облачный профиль подключён")
        : i18n.t("Войти, чтобы синхронизировать прогресс между устройствами.");
    }
    if (signOutButton) signOutButton.hidden = !data.authUser;

    // Stats
    const markers = data.markers || [];
    const total = markers.length;
    const instock = markers.filter(function (m) { return m.inStock; }).length;
    const dry = markers.filter(function (m) { return m.isDry; }).length;
    getEl("stat-total").textContent = total;
    getEl("stat-instock").textContent = instock;
    getEl("stat-dry").textContent = dry;
    renderWishlist();
    renderCreativeRhythm(data);

    // Level / rank
    const rankLabel = getEl("profile-rank-label");
    const xpLabel = getEl("profile-xp-label");
    const authorName = data.authorName || "Художник";
    const authorDisplay = getEl("profile-author-display");
    const authorInput = getEl("profile-author-name");
    if (authorDisplay) authorDisplay.textContent = authorName;
    if (authorInput && document.activeElement !== authorInput) authorInput.value = authorName;
    if (rankLabel) rankLabel.textContent = "Уровень 1";
    if (xpLabel) xpLabel.textContent = "0 XP";
  }

  function showAppTourStep(step) {
    const modal = getEl("modal-app-onboarding");
    if (!modal) return;
    const currentStep = Math.max(0, Math.min(4, Number(step) || 0));
    modal.hidden = false;
    modal.querySelectorAll("[data-tour-step]").forEach(function (slide) {
      slide.hidden = Number(slide.dataset.tourStep) !== currentStep;
    });
    const actions = getEl("app-onboarding-tour-actions");
    const skip = getEl("btn-app-onboarding-skip");
    const back = getEl("btn-app-onboarding-back");
    const next = getEl("btn-app-onboarding-next");
    const start = getEl("btn-app-onboarding-start");
    if (actions) actions.hidden = currentStep === 0;
    if (skip) skip.hidden = currentStep === 0;
    if (back) back.hidden = currentStep < 2;
    if (next) next.hidden = currentStep === 0 || currentStep === 4;
    if (start) start.hidden = currentStep !== 4;
    const feedback = getEl("app-onboarding-feedback");
    if (feedback) feedback.textContent = "";
  }

  function saveAppTourAuthorName() {
    const input = getEl("app-onboarding-author-name");
    const name = input ? input.value.trim() : "";
    if (!name) return true;
    try {
      db.setAuthorName(name);
      return true;
    } catch (error) {
      console.error("Could not save the onboarding author name.", error);
      const feedback = getEl("app-onboarding-feedback");
      if (feedback) feedback.textContent = error.message;
      return false;
    }
  }

  function finishAppTour() {
    try {
      localStorage.setItem("kolorium_onboarding_done", "1");
    } catch (error) {
      console.error("Could not save Kolorium onboarding progress.", error);
      const feedback = getEl("app-onboarding-feedback");
      if (feedback) feedback.textContent = "Не удалось сохранить прохождение обучения. Оно может появиться снова при следующем запуске.";
    }
    getEl("modal-app-onboarding").hidden = true;
  }

  function startFirstLaunchOnboarding() {
    let onboardingDone = false;
    try {
      onboardingDone = localStorage.getItem("kolorium_onboarding_done") === "1";
    } catch (error) {
      console.warn("Could not read Kolorium onboarding progress.", error);
    }
    if (onboardingDone) return;
    const input = getEl("app-onboarding-author-name");
    const savedName = db.getState().authorName;
    if (input && savedName && savedName !== "Художник") input.value = savedName;
    showAppTourStep(0);
  }

  function handleAppTourClick(event) {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("button");
    if (!button) return;

    if (button.id === "btn-app-onboarding-cloud") {
      if (!saveAppTourAuthorName()) return;
      const authScreen = getEl("auth-welcome-screen");
      if (!authScreen) {
        console.error("The cloud sign-in screen is missing.");
        return;
      }
      appTourWaitingForAuth = true;
      const authFeedback = getEl("auth-feedback");
      if (authFeedback) authFeedback.textContent = "Для облачной синхронизации понадобится стабильное подключение к интернету.";
      getEl("modal-app-onboarding").hidden = true;
      authScreen.hidden = false;
    } else if (button.id === "btn-app-onboarding-offline") {
      if (!saveAppTourAuthorName()) return;
      try {
        db.dismissAuthWelcome();
      } catch (error) {
        console.error("Could not save offline mode preference.", error);
        const feedback = getEl("app-onboarding-feedback");
        if (feedback) feedback.textContent = error.message;
        return;
      }
      showAppTourStep(1);
    } else if (button.id === "btn-auth-guest") {
      try {
        db.dismissAuthWelcome();
      } catch (error) {
        console.error("Could not save guest mode preference.", error);
        const authFeedback = getEl("auth-feedback");
        if (authFeedback) authFeedback.textContent = error.message;
        return;
      }
      getEl("auth-welcome-screen").hidden = true;
      if (appTourWaitingForAuth) {
        appTourWaitingForAuth = false;
        showAppTourStep(1);
      }
    } else if (button.id === "btn-app-onboarding-skip" || button.id === "btn-app-onboarding-start") {
      if (saveAppTourAuthorName()) finishAppTour();
    } else if (button.id === "btn-app-onboarding-next") {
      const visibleStep = document.querySelector("#modal-app-onboarding [data-tour-step]:not([hidden])");
      if (visibleStep) showAppTourStep(Number(visibleStep.dataset.tourStep) + 1);
    } else if (button.id === "btn-app-onboarding-back") {
      const visibleStep = document.querySelector("#modal-app-onboarding [data-tour-step]:not([hidden])");
      if (visibleStep) showAppTourStep(Number(visibleStep.dataset.tourStep) - 1);
    } else if (button.id === "btn-replay-app-tour") {
      const input = getEl("app-onboarding-author-name");
      const savedName = db.getState().authorName;
      if (input && savedName && savedName !== "Художник") input.value = savedName;
      showAppTourStep(0);
    }
  }

  document.addEventListener("click", handleAppTourClick);

  renderLanguageSwitcher(getEl("auth-language-switcher"), true);
  document.addEventListener("click", function (event) {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("#profile-language-switcher [data-language], #auth-language-switcher [data-language]");
    if (!button || !i18n || typeof i18n.setLanguage !== "function") return;
    i18n.setLanguage(button.dataset.language);
    renderLanguageSwitcher(getEl("profile-language-switcher"), false);
    renderLanguageSwitcher(getEl("auth-language-switcher"), true);
  });

  $all(".bottom-sheet-handle").forEach(function (handle) {
    let pointerId = null;
    let startY = 0;
    handle.addEventListener("pointerdown", function (event) {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      pointerId = event.pointerId;
      startY = event.clientY;
      if (handle.setPointerCapture) handle.setPointerCapture(pointerId);
    });
    handle.addEventListener("pointerup", function (event) {
      if (event.pointerId !== pointerId) return;
      const draggedDown = event.clientY - startY > 60;
      pointerId = null;
      if (draggedDown) {
        const sheet = handle.closest(".bottom-sheet");
        if (sheet) sheet.hidden = true;
      }
    });
    handle.addEventListener("pointercancel", function (event) {
      if (event.pointerId === pointerId) pointerId = null;
    });
  });

  function renderGallery() {
    const data = db.getState();
    const artworks = Array.isArray(data.artworks) ? data.artworks : [];
    getEl("gallery-done-count").textContent = String(artworks.length);
    getEl("gallery-empty").hidden = artworks.length > 0;
    const grid = getEl("gallery-grid");
    grid.innerHTML = "";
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
      date.textContent = Number.isNaN(completedAt.getTime()) ? "" : completedAt.toLocaleDateString("ru-RU");
      info.appendChild(date);
      const share = document.createElement("button");
      share.className = "gallery-share";
      share.type = "button";
      share.dataset.shareArtwork = artwork.id;
      share.textContent = "Поделиться";
      const remove = document.createElement("button");
      remove.className = "gallery-delete";
      remove.type = "button";
      remove.dataset.deleteArtwork = artwork.id;
      remove.textContent = "Удалить";
      info.appendChild(share);
      info.appendChild(remove);
      card.appendChild(photo);
      card.appendChild(info);
      grid.appendChild(card);
    });
  }

  function getCurrentThemeWeek() {
    const monday = new Date();
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const weekId = monday.getFullYear() + "-" + String(monday.getMonth() + 1).padStart(2, "0") +
      "-" + String(monday.getDate()).padStart(2, "0");
    const themes = [
      { title: "Зимняя магия: уютные огни и тёплые окна", prompt: "Добавь в раскраску мягкие тени, свет в окнах и любимые зимние детали." },
      { title: "Цветочная история: сад после дождя", prompt: "Поиграй с зелёными оттенками, каплями и яркими цветами после летнего дождя." },
      { title: "Любимые герои в новых цветах", prompt: "Выбери персонажа и придумай для него неожиданную, но гармоничную палитру." },
      { title: "Уютный уголок для отдыха", prompt: "Раскрась маленькую сцену дома, кафе или мастерской в спокойных тёплых тонах." }
    ];
    const weekNumber = Math.floor(monday.getTime() / 604800000);
    const theme = themes[((weekNumber % themes.length) + themes.length) % themes.length];
    return { id: weekId, title: theme.title, prompt: theme.prompt };
  }

  function getCommunityFeedWorkCount() {
    return (state.communityPosts || []).length + (db.getState().artworks || []).length;
  }

  function renderCommunityTheme(workCount) {
    const theme = getCurrentThemeWeek();
    const joined = db.getState().themeWeekJoinedId === theme.id;
    const card = getEl("theme-week-card");
    card.innerHTML = "";
    const badge = document.createElement("span");
    badge.className = "theme-week-seasonal";
    badge.textContent = "Тема недели · " + theme.id;
    const title = document.createElement("h2");
    title.textContent = theme.title;
    const prompt = document.createElement("p");
    prompt.textContent = theme.prompt;
    const invite = document.createElement("p");
    invite.textContent = "Выбери любую страницу, удели ей время в своём ритме и поделись результатом с сообществом.";
    const actions = document.createElement("div");
    actions.className = "theme-week-actions";
    const join = document.createElement("button");
    join.type = "button";
    join.className = joined ? "secondary-button" : "primary-button";
    join.id = "btn-theme-week-join";
    join.setAttribute("aria-pressed", joined ? "true" : "false");
    join.textContent = joined ? "Вы участвуете · Выложить работу" : "Участвовать и выложить работу";
    const participants = document.createElement("span");
    participants.className = "theme-week-participants";
    participants.id = "theme-week-work-count";
    participants.textContent = "Работ в ленте: " +
      (Number.isFinite(workCount) ? workCount : getCommunityFeedWorkCount());
    actions.appendChild(join);
    actions.appendChild(participants);
    card.appendChild(badge);
    card.appendChild(title);
    card.appendChild(prompt);
    card.appendChild(invite);
    card.appendChild(actions);
    renderCommunityDigest();
  }

  function renderCommunityDigest() {
    const now = new Date();
    const monthWorks = (db.getState().artworks || []).filter(function (artwork) {
      const date = new Date(artwork.completedAt || "");
      return !Number.isNaN(date.getTime()) && date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth();
    });
    const remoteMonthPosts = (state.communityPosts || []).filter(function (post) {
      const date = new Date(post.created_at || post.createdAt || "");
      return !Number.isNaN(date.getTime()) && date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth();
    });
    const total = monthWorks.length + remoteMonthPosts.length;
    getEl("monthly-digest-pages").textContent = total
      ? "В этом месяце сообщество поделилось " + total + " " + (total === 1 ? "работой" : "работами") +
        ". Каждая страница — маленькая история, созданная в своём темпе."
      : "Месяц только собирает новые истории. Поделись первой раскрашенной страницей — она появится и в галерее, и в ленте сообщества.";
    getEl("monthly-digest-shade").textContent =
      "Главный оттенок подборки — мягкий розовый, который хорошо сочетается с тёплыми нейтральными цветами.";
    const showcase = getEl("monthly-shade-showcase");
    showcase.innerHTML =
      '<span class="monthly-shade-swatch" role="img" aria-label="Образец оттенка Пыльная роза"></span>' +
      '<div class="monthly-shade-copy"><strong>Пыльная роза</strong>' +
      '<span>GuangNa 632 · Ohuhu R18 · Copic RV14</span>' +
      '<span>Нежный приглушённый розовый для лепестков, деталей и мягких теней.</span></div>' +
      '<button id="btn-match-monthly-shade" class="secondary-button" type="button">Подобрать в палитре</button>';
  }

  function renderCommunityFeed() {
    const data = db.getState();
    const artworks = (data.artworks || []).map(function (artwork) {
      return {
        id: artwork.id,
        authorName: data.authorName || "Художник",
        bookTitle: artwork.bookTitle,
        pageNumber: artwork.pageNumber,
        photoDataUrl: artwork.photoDataUrl,
        caption: artwork.notes,
        createdAt: artwork.completedAt,
        localArtwork: true
      };
    });
    const remotePosts = state.communityPosts || [];
    const posts = remotePosts.concat(artworks);
    const list = getEl("community-feed-list");
    list.innerHTML = "";
    if (!posts.length) {
      const empty = document.createElement("p");
      empty.className = "top-markers-empty";
      empty.textContent = "Лента пока ждёт первые работы. Опубликуй свою раскраску — она появится здесь.";
      list.appendChild(empty);
    }
    posts.forEach(function (post) {
      const card = document.createElement("article");
      card.className = "community-post-card";
      card.dataset.postId = String(post.id || "");
      const photoUrl = post.photoDataUrl || post.photo_data_url || post.photo_url || post.image_url || "";
      if (photoUrl) {
        const photo = document.createElement("img");
        photo.className = "community-post-photo";
        photo.src = photoUrl;
        photo.alt = String(post.bookTitle || post.book_title || "Работа из галереи");
        photo.loading = "lazy";
        card.appendChild(photo);
      }
      const info = document.createElement("div");
      info.className = "community-post-info";
      const heading = document.createElement("div");
      heading.className = "community-post-author";
      const author = document.createElement("strong");
      author.textContent = String(post.authorName || post.author_name || "Художник");
      const badge = document.createElement("span");
      badge.className = "community-post-badge";
      badge.textContent = String(post.bookTitle || post.book_title || "Раскраска") +
        " · Страница " + String(post.pageNumber || post.page_number || "");
      heading.appendChild(author);
      heading.appendChild(badge);
      info.appendChild(heading);
      const captionText = String(post.caption || "").trim();
      if (captionText) {
        const caption = document.createElement("p");
        caption.className = "community-post-caption";
        caption.textContent = captionText;
        info.appendChild(caption);
      }
      const markerList = post.markersUsed || post.markers_used || [];
      const markerTags = Array.isArray(markerList) ? markerList : String(markerList).split(/[,;]+/);
      if (markerTags.length) {
        const markers = document.createElement("div");
        markers.className = "community-post-markers";
        markerTags.forEach(function (marker) {
          const tag = document.createElement("span");
          tag.textContent = String(marker).trim();
          if (tag.textContent) markers.appendChild(tag);
        });
        if (markers.childNodes.length) info.appendChild(markers);
      }
      const createdAt = post.createdAt || post.created_at;
      if (createdAt) {
        const date = document.createElement("time");
        date.className = "gallery-date";
        date.dateTime = String(createdAt);
        const parsedDate = new Date(createdAt);
        date.textContent = Number.isNaN(parsedDate.getTime()) ? "" : parsedDate.toLocaleDateString("ru-RU");
        info.appendChild(date);
      }
      const actions = document.createElement("div");
      actions.className = "community-post-actions";
      const likeButton = document.createElement("button");
      likeButton.className = "community-post-like";
      likeButton.type = "button";
      likeButton.dataset.communityAction = "like";
      likeButton.dataset.postId = String(post.id || "");
      likeButton.setAttribute("aria-label", "Нравится");
      likeButton.setAttribute("aria-pressed", isCommunityPostLiked(post) ? "true" : "false");
      likeButton.textContent = "♥ " + getCommunityLikeCount(post);
      const commentButton = document.createElement("button");
      commentButton.className = "community-post-comment";
      commentButton.type = "button";
      commentButton.dataset.communityAction = "comment";
      commentButton.dataset.postId = String(post.id || "");
      commentButton.setAttribute("aria-label", "Комментарии");
      commentButton.textContent = "💬 " + getCommunityCommentCount(post);
      actions.appendChild(likeButton);
      actions.appendChild(commentButton);
      info.appendChild(actions);
      card.appendChild(info);
      list.appendChild(card);
    });
    renderCommunityTheme(posts.length);
  }

  function getLocalLikedPostIds() {
    try {
      const stored = JSON.parse(window.localStorage.getItem("KOLORIUM_LOCAL_LIKES") || "[]");
      return Array.isArray(stored) ? stored.map(String) : [];
    } catch (error) {
      console.warn("Could not read locally saved community likes.", error);
      return [];
    }
  }

  function getLocalPostComments(postId) {
    try {
      const stored = JSON.parse(window.localStorage.getItem("KOLORIUM_LOCAL_COMMENTS") || "{}");
      return stored && Array.isArray(stored[String(postId)]) ? stored[String(postId)] : [];
    } catch (error) {
      console.warn("Could not read locally saved community comments.", error);
      return [];
    }
  }

  function saveLocalPostComments(postId, comments) {
    let stored;
    try {
      stored = JSON.parse(window.localStorage.getItem("KOLORIUM_LOCAL_COMMENTS") || "{}");
    } catch (error) {
      console.warn("Replacing unreadable local community comments.", error);
      stored = {};
    }
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) stored = {};
    stored[String(postId)] = comments;
    window.localStorage.setItem("KOLORIUM_LOCAL_COMMENTS", JSON.stringify(stored));
  }

  function getCommunityPostById(postId) {
    const id = String(postId || "");
    const remotePost = (state.communityPosts || []).find(function (post) {
      return String(post.id || "") === id;
    });
    if (remotePost) return remotePost;
    const data = db.getState();
    const artwork = (data.artworks || []).find(function (item) {
      return String(item.id || "") === id;
    });
    if (artwork) {
      return {
        id: artwork.id,
        authorName: data.authorName || "Художник",
        bookTitle: artwork.bookTitle,
        pageNumber: artwork.pageNumber,
        photoDataUrl: artwork.photoDataUrl,
        caption: artwork.notes,
        createdAt: artwork.completedAt,
        localArtwork: true
      };
    }
    return null;
  }

  function isCommunityPostLiked(post) {
    const postId = String(post.id || "");
    if (post.localArtwork) return getLocalLikedPostIds().indexOf(postId) !== -1;
    const cloud = window.KoloriumCloud;
    return !!(cloud && typeof cloud.isCommunityPostLiked === "function" &&
      cloud.isCommunityPostLiked(postId));
  }

  function getCommunityLikeCount(post) {
    const value = Number(post.likes_count != null ? post.likes_count : post.likesCount);
    const count = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
    return post.localArtwork && getLocalLikedPostIds().indexOf(String(post.id || "")) !== -1
      ? Math.max(1, count)
      : count;
  }

  function getCommunityCommentCount(post) {
    if (post.localArtwork) return getLocalPostComments(post.id).length;
    const cached = state.communityCommentCache[String(post.id || "")];
    const value = Number(post.comments_count || post.comment_count || post.commentsCount || 0);
    const count = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
    return Array.isArray(cached) ? Math.max(count, cached.length) : count;
  }

  function renderPostComments(comments) {
    const list = getEl("post-comments-list");
    list.innerHTML = "";
    if (!comments.length) {
      const empty = document.createElement("p");
      empty.className = "post-comments-empty";
      empty.textContent = "Пока нет комментариев.";
      list.appendChild(empty);
      return;
    }
    comments.forEach(function (comment) {
      const item = document.createElement("article");
      item.className = "post-comment";
      const author = document.createElement("strong");
      author.textContent = String(comment.authorName || comment.author_name || "Художник");
      const body = document.createElement("p");
      body.textContent = String(comment.body || comment.comment || "");
      item.appendChild(author);
      item.appendChild(body);
      list.appendChild(item);
    });
  }

  function openPostComments(postId) {
    const post = getCommunityPostById(postId);
    if (!post) {
      getEl("community-feed-feedback").textContent = "Не удалось найти эту публикацию.";
      return;
    }
    state.activeCommentPostId = String(post.id);
    getEl("comment-author-name").value = db.getState().authorName || "";
    getEl("comment-body").value = "";
    getEl("post-comment-feedback").textContent = "";
    openModal("modal-post-comments");
    if (post.localArtwork) {
      renderPostComments(getLocalPostComments(post.id));
      return;
    }
    const cloud = window.KoloriumCloud;
    if (!cloud || typeof cloud.fetchPostComments !== "function") {
      getEl("post-comment-feedback").textContent = "Комментарии пока недоступны.";
      renderPostComments([]);
      return;
    }
    getEl("post-comments-list").textContent = "Загружаем комментарии…";
    const requestToken = (state.communityCommentRequestTokens[String(post.id)] || 0) + 1;
    state.communityCommentRequestTokens[String(post.id)] = requestToken;
    Promise.resolve().then(function () {
      return cloud.fetchPostComments(post.id);
    }).then(function (comments) {
      if (!Array.isArray(comments)) throw new TypeError("The comments response is not a list.");
      if (state.activeCommentPostId !== String(post.id) ||
          state.communityCommentRequestTokens[String(post.id)] !== requestToken) return;
      state.communityCommentCache[String(post.id)] = comments;
      post.comments_count = comments.length;
      renderPostComments(comments);
      renderCommunityFeed();
    }).catch(function (error) {
      console.error("Could not load community post comments.", error);
      if (state.activeCommentPostId === String(post.id) &&
          state.communityCommentRequestTokens[String(post.id)] === requestToken) {
        getEl("post-comment-feedback").textContent = "Не удалось загрузить комментарии: " + error.message;
        renderPostComments([]);
      }
    });
  }

  function handleCommunityLike(button) {
    const post = getCommunityPostById(button.dataset.postId);
    if (!post) return;
    const postId = String(post.id);
    const wasLiked = button.getAttribute("aria-pressed") === "true";
    const currentCount = getCommunityLikeCount(post);
    if (post.localArtwork) {
      const likedIds = getLocalLikedPostIds();
      const updatedIds = wasLiked
        ? likedIds.filter(function (id) { return id !== postId; })
        : likedIds.concat([postId]);
      try {
        window.localStorage.setItem("KOLORIUM_LOCAL_LIKES", JSON.stringify(updatedIds));
        renderCommunityFeed();
      } catch (error) {
        console.error("Could not save a local community like.", error);
        getEl("community-feed-feedback").textContent = "Не удалось сохранить отметку «Нравится»: " + error.message;
      }
      return;
    }
    const cloud = window.KoloriumCloud;
    if (!cloud || typeof cloud.toggleLikeCommunityPost !== "function") {
      getEl("community-feed-feedback").textContent = "Реакции сообщества сейчас недоступны.";
      return;
    }
    try {
      const request = cloud.toggleLikeCommunityPost(post.id);
      Promise.resolve(request).then(function (result) {
        post.likes_count = result.likesCount;
        renderCommunityFeed();
      }).catch(function (error) {
        post.likes_count = currentCount;
        console.error("Could not save the community like.", error);
        getEl("community-feed-feedback").textContent = "Не удалось сохранить отметку «Нравится»: " + error.message;
        renderCommunityFeed();
      });
    } catch (error) {
      console.error("Could not update the community like.", error);
      getEl("community-feed-feedback").textContent = "Не удалось сохранить отметку «Нравится»: " + error.message;
    }
  }

  async function submitPostComment(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const postId = state.activeCommentPostId;
    const post = getCommunityPostById(postId);
    const authorName = getEl("comment-author-name").value.trim();
    const body = getEl("comment-body").value.trim();
    const feedback = getEl("post-comment-feedback");
    if (!post || !authorName || !body) {
      feedback.textContent = "Укажи имя автора и текст комментария.";
      return;
    }
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    feedback.textContent = "";
    try {
      const comment = { authorName: authorName, body: body, createdAt: new Date().toISOString() };
      if (post.localArtwork) {
        const comments = getLocalPostComments(postId);
        comments.push(comment);
        saveLocalPostComments(postId, comments);
        renderPostComments(comments);
        feedback.textContent = "Комментарий сохранён на устройстве.";
      } else {
        const cloud = window.KoloriumCloud;
        if (!cloud || typeof cloud.addPostComment !== "function") {
          throw new Error("Комментарии сообщества сейчас недоступны.");
        }
        const previousCount = getCommunityCommentCount(post);
        const response = await cloud.addPostComment(postId, authorName, body);
        const returnedComment = Array.isArray(response) ? response[0] : response;
        const comments = (state.communityCommentCache[postId] || []).slice();
        comments.push(returnedComment && typeof returnedComment === "object" ? returnedComment : comment);
        state.communityCommentCache[postId] = comments;
        state.communityCommentRequestTokens[postId] =
          (state.communityCommentRequestTokens[postId] || 0) + 1;
        post.comments_count = Math.max(previousCount + 1, comments.length);
        renderPostComments(comments);
        feedback.textContent = "Комментарий опубликован.";
      }
      getEl("comment-body").value = "";
      renderCommunityFeed();
    } catch (error) {
      console.error("Could not submit a community post comment.", error);
      feedback.textContent = "Не удалось отправить комментарий: " + error.message;
    } finally {
      submit.disabled = false;
    }
  }

  function openCommunityComposer(context) {
    const postForm = getEl("form-community-post");
    postForm.reset();
    getEl("community-post-feedback").textContent = "";
    getEl("community-author-name").value = db.getState().authorName || "Художник";
    state.communityComposerPhotoDataUrl = context && context.photoDataUrl || "";
    getEl("community-photo-file").required = !state.communityComposerPhotoDataUrl;
    const preview = getEl("community-photo-preview");
    preview.hidden = !state.communityComposerPhotoDataUrl;
    preview.src = state.communityComposerPhotoDataUrl || "";
    populateBookSelect(getEl("community-book"), getEl("community-custom-book-label"),
      getEl("community-custom-book"), context && context.bookId);
    if (context && context.pageNumber) getEl("community-page").value = String(context.pageNumber);
    getEl("modal-community-post").hidden = false;
  }

  function openAddWorkModal(context) {
    const form = getEl("form-add-work");
    form.reset();
    getEl("work-feedback").textContent = "";
    populateBookSelect(getEl("work-book"), getEl("work-custom-book-label"), getEl("work-custom-book"),
      context && context.bookId);
    if (context && context.pageNumber) getEl("work-page").value = String(context.pageNumber);
    getEl("modal-add-work").hidden = false;
  }

  function refreshCommunityFeed() {
    const cloud = window.KoloriumCloud;
    const feedback = getEl("community-feed-feedback");
    if (!cloud || typeof cloud.fetchCommunityPosts !== "function") {
      renderCommunityFeed();
      feedback.textContent = "Показаны сохранённые на устройстве работы.";
      return Promise.resolve();
    }
    feedback.textContent = "Обновляем ленту сообщества…";
    const refreshButton = getEl("btn-refresh-community");
    refreshButton.disabled = true;
    return cloud.fetchCommunityPosts(25).then(function (posts) {
      state.communityPosts = Array.isArray(posts) ? posts : [];
      feedback.textContent = "";
      renderCommunityFeed();
      if (typeof cloud.fetchMonthlyCommunityDigest === "function") {
        return cloud.fetchMonthlyCommunityDigest().then(function (monthlyPosts) {
          if (Array.isArray(monthlyPosts)) state.monthlyDigestPosts = monthlyPosts;
          renderCommunityDigest();
        }).catch(function (error) {
          console.warn("Could not refresh the monthly community digest.", error);
          feedback.textContent = "Лента обновлена; дайджест пока показывает сохранённые работы.";
        });
      }
      return undefined;
    }).catch(function (error) {
      console.error("Could not refresh the community feed.", error);
      feedback.textContent = "Не удалось обновить общую ленту. Сохранённые работы доступны офлайн.";
      renderCommunityFeed();
    }).finally(function () {
      refreshButton.disabled = false;
    });
  }

  function finishArtworkSave() {
    let data = db.getState();
    ensureContributionProUnlock(data);
    data = db.getState();
    renderProfile();
    renderGallery();
    if (state.currentBookId && typeof window.uiBooksRefresh === "function") {
      window.uiBooksRefresh();
    }
    return data;
  }

  async function submitGalleryArtwork(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const feedback = getEl("work-feedback");
    feedback.textContent = "";
    try {
      const photoDataUrl = await compressPhotoFile(getEl("work-photo").files[0]);
      const pageNumber = Number(getEl("work-page").value);
      const book = resolveBookSelection(getEl("work-book"), getEl("work-custom-book"), pageNumber);
      db.addArtwork({
        bookId: book.id,
        pageNumber: pageNumber,
        duration: getEl("work-time").value,
        note: getEl("work-note").value,
        photoDataUrl: photoDataUrl
      });
      finishArtworkSave();
      form.reset();
      closeModal("modal-add-work");
      toast("Работа добавлена в галерею");
    } catch (error) {
      console.error("Could not save artwork to the gallery.", error);
      feedback.textContent = "Не удалось сохранить работу: " + error.message;
    }
  }

  async function submitCommunityArtwork(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const feedback = getEl("community-post-feedback");
    const submit = getEl("btn-submit-community-post");
    feedback.textContent = "";
    submit.disabled = true;
    try {
      const photoFile = getEl("community-photo-file").files[0];
      const photoDataUrl = state.communityComposerPhotoDataUrl || await compressPhotoFile(photoFile);
      const authorName = getEl("community-author-name").value.trim();
      const pageNumber = Number(getEl("community-page").value);
      const markersUsed = getEl("community-markers").value.split(/[,;]+/).map(function (value) {
        return value.trim();
      }).filter(Boolean);
      const caption = getEl("community-caption").value;
      const book = resolveBookSelection(getEl("community-book"), getEl("community-custom-book"), pageNumber);
      if (!authorName || authorName.length > 80) throw new TypeError("Имя автора должно содержать от 1 до 80 символов.");
      const artwork = db.addArtwork({
        bookId: book.id,
        pageNumber: pageNumber,
        note: getEl("community-caption").value,
        photoDataUrl: photoDataUrl
      });
      try {
        db.setAuthorName(authorName);
        db.recordCommunityPost();
      } catch (error) {
        console.error("The artwork was saved, but its community details could not be updated.", error);
        feedback.textContent = "Работа сохранена; часть данных сообщества не обновилась: " + error.message;
      }
      finishArtworkSave();
      state.communityComposerPhotoDataUrl = "";
      form.reset();
      closeModal("modal-community-post");
      setActiveTab("gallery");
      setGalleryView("personal");
      toast("Работа опубликована в Галерее и ленте сообщества");
      renderCommunityFeed();

      const cloud = window.KoloriumCloud;
      if (cloud && typeof cloud.createCommunityPost === "function") {
        compressCommunityPhotoForCloud(photoDataUrl).then(function (compressedPhotoDataUrl) {
          return cloud.createCommunityPost({
            authorName: authorName,
            authorAvatar: db.getState().userAvatar || "",
            bookTitle: book.title,
            pageNumber: pageNumber,
            markersUsed: markersUsed,
            caption: caption,
            photoDataUrl: compressedPhotoDataUrl
          });
        }).then(function (post) {
          if (Array.isArray(post) && post.length) state.communityPosts.unshift(post[0]);
          else if (post && typeof post === "object") state.communityPosts.unshift(post);
          renderCommunityFeed();
        }).catch(function (error) {
          console.warn("The artwork is saved locally, but cloud publication failed.", error);
          getEl("community-feed-feedback").textContent =
            "Работа сохранена в вашей коллекции (офлайн-режим).";
        });
      }
      getEl("community-author-name").value = db.getState().authorName;
    } catch (error) {
      console.error("Could not publish community artwork locally.", error);
      feedback.textContent = "Не удалось опубликовать работу: " + error.message;
    } finally {
      submit.disabled = false;
    }
  }

  function openProStatus() {
    const data = db.getState();
    const count = Math.min(10, getContributedPageCount(data));
    getEl("pro-contribution-progress").textContent = "Вклад в базу: " + count + " / 10 страниц";
    getEl("pro-contribution-copy").textContent =
      "Kolorium Про можно открыть, опубликовав 10 разных раскрашенных страниц в Галерее, или поддержав автора.";
    selectProPlan(state.selectedProPlan);
    getEl("pro-purchase-feedback").textContent = "";
    getEl("promo-feedback").textContent = "";
    openModal("modal-pro-paywall");
  }

  function selectProPlan(plan) {
    const planId = String(plan);
    if (["30", "90", "180", "365"].indexOf(planId) === -1) return;
    state.selectedProPlan = planId;
    $all("#modal-pro-paywall [data-pro-plan]").forEach(function (button) {
      const active = button.dataset.proPlan === planId;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function openTelegramProPayment() {
    const cloud = window.KoloriumCloud;
    const feedback = getEl("pro-purchase-feedback");
    try {
      if (!cloud || typeof cloud.openTelegramPayment !== "function") {
        throw new Error("Telegram Stars payment is unavailable.");
      }
      cloud.openTelegramPayment(state.selectedProPlan, cloud.TELEGRAM_INVOICE_URL);
      feedback.textContent = i18n.t("Продолжи оформление в Telegram.");
    } catch (error) {
      console.error("Could not open Telegram Stars payment.", error);
      feedback.textContent = "Не удалось открыть оплату Telegram Stars: " + error.message;
    }
  }

  function openBoostyProPayment() {
    const cloud = window.KoloriumCloud;
    const feedback = getEl("pro-purchase-feedback");
    try {
      if (!cloud || typeof cloud.openBoosty !== "function") {
        throw new Error("Boosty payment is unavailable.");
      }
      cloud.openBoosty();
      feedback.textContent = i18n.t("Страница Boosty открыта для поддержки автора.");
    } catch (error) {
      console.error("Could not open Boosty.", error);
      feedback.textContent = "Не удалось открыть Boosty: " + error.message;
    }
  }

  async function submitProPromo(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const feedback = getEl("promo-feedback");
    const submit = form.querySelector('button[type="submit"]');
    const code = getEl("pro-promo-code").value.trim();
    const cloud = window.KoloriumCloud;
    feedback.textContent = "";
    submit.disabled = true;
    try {
      if (!cloud || typeof cloud.redeemOneTimePromoCode !== "function") {
        throw new Error("Promo codes are unavailable.");
      }
      const result = await cloud.redeemOneTimePromoCode(code);
      renderProfile();
      feedback.textContent = result && result.kind === "family"
        ? "Семейный промокод активирован. Kolorium Про открыт!"
        : "Промокод активирован. Kolorium Про открыт!";
      getEl("pro-promo-code").value = "";
    } catch (error) {
      console.error("Could not redeem the Kolorium Pro promo code.", error);
      feedback.textContent = error && error.code === "PROMO_INVALID"
        ? "Промокод недействителен или уже использован."
        : "Не удалось активировать промокод: " + error.message;
    } finally {
      submit.disabled = false;
    }
  }

  function exportBackup() {
    const link = document.createElement("a");
    const url = URL.createObjectURL(new Blob([JSON.stringify(db.getState(), null, 2)], {
      type: "application/json"
    }));
    link.href = url;
    link.download = "kolorium-backup.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 0);
    db.recordBackupExport();
    getEl("backup-feedback").textContent = "Резервная копия скачана.";
    renderProfile();
  }

  function importBackupFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        db.restoreBackup(parsed);
        getEl("backup-feedback").textContent = "Резервная копия восстановлена.";
        renderProfile();
        renderGallery();
        if (typeof window.uiBooksRefresh === "function") window.uiBooksRefresh();
        if (typeof window.uiKitsRefresh === "function") window.uiKitsRefresh();
      } catch (error) {
        console.error("Could not restore the selected backup.", error);
        getEl("backup-feedback").textContent = "Не удалось восстановить копию: " + error.message;
      }
    };
    reader.onerror = function () {
      console.error("Could not read the selected backup file.", reader.error);
      getEl("backup-feedback").textContent = "Не удалось прочитать файл резервной копии.";
    };
    reader.readAsText(file);
  }

  function restoreCloudAuthInBackground() {
    const cloud = window.KoloriumCloud;
    if (!cloud) return;
    Promise.resolve().then(function () {
      if (typeof cloud.completeOAuthCallback !== "function") {
        throw new Error("Восстановление облачной авторизации недоступно.");
      }
      return cloud.completeOAuthCallback();
    }).then(function (authResult) {
      if (authResult && authResult.user) return authResult;
      if (typeof cloud.getExistingAuthUser !== "function") return null;
      return cloud.getExistingAuthUser();
    }).then(function (authResult) {
      if (!authResult || !authResult.user) return;
      db.setAuthUser(authResult.user);
      renderProfile();
    }).catch(function (error) {
      console.error("Could not restore the cloud authentication session.", error);
      const message = i18n.t("Не удалось выполнить вход.") + " " + error.message;
      const feedback = getEl("auth-feedback");
      if (feedback && !getEl("auth-welcome-screen").hidden) feedback.textContent = message;
      const status = getEl("profile-auth-status");
      if (status) status.textContent = message;
    });
  }

  function submitEmailSignIn(event) {
    event.preventDefault();
    const form = getEl("auth-email-form");
    if (!form.reportValidity()) return;
    const feedback = getEl("auth-feedback");
    const submitButton = form.querySelector('button[type="submit"]');
    const cloud = window.KoloriumCloud;
    const email = String(getEl("auth-email").value || "").trim();
    if (!cloud || typeof cloud.sendEmailMagicLink !== "function") {
      feedback.textContent = i18n.t("Не удалось выполнить вход.") + " Сервис входа сейчас недоступен.";
      return;
    }
    if (submitButton) submitButton.disabled = true;
    feedback.textContent = "";
    Promise.resolve().then(function () {
      return cloud.sendEmailMagicLink(email);
    }).then(function () {
      feedback.textContent = i18n.t("Мы отправили ссылку для входа на вашу почту — откройте письмо и нажмите «Sign in»");
    }).catch(function (error) {
      console.error("Could not send an email sign-in link.", error);
      feedback.textContent = i18n.t("Не удалось выполнить вход.") + " " + error.message;
    }).finally(function () {
      if (submitButton) submitButton.disabled = false;
    });
  }

  function showProviderSignInFallback() {
    getEl("auth-feedback").textContent = i18n.t("Вход через этот способ пока недоступен. Используйте электронную почту или продолжите как гость.");
  }

  function syncProfileCloud() {
    if (!db.getState().authUser) {
      getEl("auth-feedback").textContent = i18n.t("Войти, чтобы синхронизировать прогресс между устройствами.");
      getEl("auth-welcome-screen").hidden = false;
      return;
    }
    if (state.cloudSyncRunning) return;
    const cloud = window.KoloriumCloud;
    const button = getEl("btn-auth-sync");
    const status = getEl("profile-auth-status");
    if (!cloud || typeof cloud.syncUserSave !== "function") {
      status.textContent = i18n.t("Не удалось синхронизировать данные.") + " Сервис синхронизации сейчас недоступен.";
      return;
    }
    state.cloudSyncRunning = true;
    button.disabled = true;
    status.textContent = i18n.t("Синхронизация…");
    Promise.resolve().then(function () {
      return cloud.syncUserSave(db);
    }).then(function (result) {
      if (result && result.direction === "downloaded") {
        if (typeof window.uiBooksRefresh === "function") window.uiBooksRefresh();
        if (typeof window.uiKitsRefresh === "function") window.uiKitsRefresh();
        renderGallery();
        renderCommunityFeed();
      }
      renderProfile();
      status.textContent = i18n.t("Синхронизация завершена.");
    }).catch(function (error) {
      console.error("Could not synchronize the cloud profile.", error);
      status.textContent = i18n.t("Не удалось синхронизировать данные.") + " " + error.message;
    }).finally(function () {
      state.cloudSyncRunning = false;
      button.disabled = false;
    });
  }

  function signOutCloudProfile() {
    const cloud = window.KoloriumCloud;
    const button = getEl("btn-auth-signout");
    const status = getEl("profile-auth-status");
    button.disabled = true;
    try {
      if (!cloud || typeof cloud.clearAuthSession !== "function") {
        throw new Error("Сервис авторизации сейчас недоступен.");
      }
      cloud.clearAuthSession();
      db.setAuthUser(null);
      renderProfile();
      status.textContent = i18n.t("Вы вышли из облачного профиля.");
    } catch (error) {
      console.error("Could not sign out from the cloud profile.", error);
      status.textContent = i18n.t("Не удалось выполнить вход.") + " " + error.message;
    } finally {
      button.disabled = false;
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (domHandlersInitialized) return;
    domHandlersInitialized = true;
    if (!db || !db.init) {
      console.error("KoloriumDB not ready");
      return;
    }

    const backBtn = getEl("btn-back");
    const navButtons = $all("#bottom-nav .nav-button");
    const segmentButtons = $all("#segmented-pill .segment-pill");
    const galleryButtons = $all(".gallery-tab");
    const communityExtraButtons = $all(".community-extra-tab");
    const openAddWorkBtn = getEl("btn-open-add-work");
    const openComposerBtn = getEl("btn-open-community-composer");

    navButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        setActiveTab(btn.dataset.tab);
      });
    });

    segmentButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        showSegment(btn.dataset.tab);
      });
    });

    galleryButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        setGalleryView(btn.dataset.galleryView);
      });
    });

    communityExtraButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        setCommunityExtra(btn.dataset.communityExtra || btn.id.replace("btn-community-", ""));
      });
    });

    if (openAddWorkBtn) {
      openAddWorkBtn.addEventListener("click", function () {
        openAddWorkModal(null);
      });
    }
    if (openComposerBtn) {
      openComposerBtn.addEventListener("click", function () {
        openCommunityComposer(null);
      });
    }
    getEl("btn-gallery-empty-add-work").addEventListener("click", function () {
      openCommunityComposer(null);
    });
    getEl("form-add-work").addEventListener("submit", submitGalleryArtwork);
    getEl("form-community-post").addEventListener("submit", submitCommunityArtwork);
    getEl("form-post-comment").addEventListener("submit", submitPostComment);
    getEl("form-pro-promo").addEventListener("submit", submitProPromo);
    $all("#modal-pro-paywall [data-pro-plan]").forEach(function (button) {
      button.addEventListener("click", function () {
        selectProPlan(button.dataset.proPlan);
      });
    });
    getEl("btn-pro-purchase").addEventListener("click", openTelegramProPayment);
    getEl("btn-pro-boosty").addEventListener("click", openBoostyProPayment);
    getEl("community-photo-file").addEventListener("change", function () {
      const file = getEl("community-photo-file").files[0];
      const preview = getEl("community-photo-preview");
      if (!file) {
        state.communityComposerPhotoDataUrl = "";
        preview.hidden = true;
        preview.removeAttribute("src");
        return;
      }
      const reader = new FileReader();
      reader.onload = function () {
        preview.src = String(reader.result || "");
        preview.hidden = false;
      };
      reader.onerror = function () {
        console.error("Could not preview the selected community photo.", reader.error);
        getEl("community-post-feedback").textContent = "Не удалось прочитать фотографию.";
      };
      reader.readAsDataURL(file);
    });

    getEl("btn-profile-pro").addEventListener("click", openProStatus);
    getEl("btn-open-wishlist").addEventListener("click", function () {
      renderWishlist();
      openSheet("bottom-sheet-wishlist");
    });
    getEl("btn-export-backup").addEventListener("click", function () {
      try {
        exportBackup();
      } catch (error) {
        console.error("Could not export the Kolorium backup.", error);
        getEl("backup-feedback").textContent = "Не удалось скачать копию: " + error.message;
      }
    });
    getEl("btn-import-backup").addEventListener("click", function () {
      getEl("backup-file-input").click();
    });
    getEl("backup-file-input").addEventListener("change", function (event) {
      importBackupFile(event.target.files && event.target.files[0]);
      event.target.value = "";
    });
    const authEmailForm = getEl("auth-email-form");
    if (authEmailForm) authEmailForm.addEventListener("submit", submitEmailSignIn);
    ["btn-auth-yandex", "btn-auth-google"].forEach(function (buttonId) {
      const providerButton = getEl(buttonId);
      if (providerButton) providerButton.addEventListener("click", showProviderSignInFallback);
    });
    const authSyncButton = getEl("btn-auth-sync");
    if (authSyncButton) authSyncButton.addEventListener("click", syncProfileCloud);
    const authSignOutButton = getEl("btn-auth-signout");
    if (authSignOutButton) authSignOutButton.addEventListener("click", signOutCloudProfile);
    getEl("weekly-goal-days").addEventListener("change", function (event) {
      try {
        db.setWeeklyGoalDays(event.target.value);
        renderProfile();
      } catch (error) {
        console.error("Could not update the weekly creative goal.", error);
        getEl("creative-rhythm-subtitle").textContent = error.message;
      }
    });

    document.addEventListener("click", function (event) {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest("button");
      if (!button) return;
      if (button.dataset.communityAction === "like") {
        handleCommunityLike(button);
      } else if (button.dataset.communityAction === "comment") {
        openPostComments(button.dataset.postId);
      } else if (button.id === "btn-theme-week-join") {
        const theme = getCurrentThemeWeek();
        try {
          db.setThemeWeekParticipation(theme.id, true);
          renderCommunityTheme();
          openCommunityComposer(null);
        } catch (error) {
          console.error("Could not join the weekly coloring theme.", error);
          getEl("community-feed-feedback").textContent = error.message;
        }
      } else if (button.id === "btn-match-monthly-shade") {
        setActiveTab("picker");
        if (typeof window.uiPickerSetColor === "function") window.uiPickerSetColor("#C96A76");
      } else if (button.id === "btn-refresh-community") {
        refreshCommunityFeed();
      } else if (button.hasAttribute("data-share-artwork")) {
        const artwork = db.getState().artworks.find(function (item) {
          return item.id === button.dataset.shareArtwork;
        });
        if (artwork) openCommunityComposer(artwork);
      } else if (button.hasAttribute("data-delete-artwork")) {
        try {
          db.deleteArtwork(button.dataset.deleteArtwork);
          renderGallery();
          renderProfile();
          renderCommunityFeed();
        } catch (error) {
          console.error("Could not delete the gallery artwork.", error);
          getEl("community-feed-feedback").textContent = error.message;
        }
      }
    });

    // Delegated click handler for all [data-action="open-add-kit"] buttons
    document.addEventListener("click", function (e) {
      const trigger = e.target.closest('[data-action="open-add-kit"], #btn-add-kit');
      if (trigger) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof window.resetKitSize === "function") window.resetKitSize();
        getEl("bottom-sheet-brand-catalog").hidden = false;
        if (typeof window.renderBrandCatalog === "function") {
          window.renderBrandCatalog();
        }
      }
    });

    $all("[data-modal-close]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const modal = btn.closest(".modal-backdrop");
        if (modal) {
          modal.hidden = true;
          if (modal.id === "modal-post-comments") state.activeCommentPostId = null;
        }
      });
    });

    $all("[data-bottom-sheet-close]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const sheet = btn.closest(".bottom-sheet");
        if (sheet) sheet.hidden = true;
      });
    });

    backBtn.addEventListener("click", function () {
      if (state.currentBookId && typeof window.uiBooksCloseDetail === "function") {
        window.uiBooksCloseDetail();
      }
      backBtn.hidden = true;
      setActiveTab("my");
    });

    document.querySelectorAll("a[data-home]").forEach(function (link) {
      link.addEventListener("click", function (e) {
        e.preventDefault();
        backBtn.hidden = true;
        setActiveTab("my");
      });
    });

    db.init();
    setActiveTab("my");
  });

  // Module-level init (jsdom injects scripts after DOM parse, so DOMContentLoaded won't fire)
  db.init();
  setActiveTab("my");
  startFirstLaunchOnboarding();

  window.uiCore = {
    state: state,
    getEl: getEl,
    showView: showView,
    setActiveTab: setActiveTab,
    showSegment: showSegment,
    setGalleryView: setGalleryView,
    setCommunityExtra: setCommunityExtra,
    openModal: openModal,
    closeModal: closeModal,
    openSheet: openSheet,
    closeSheet: closeSheet,
    closeAllOverlays: closeAllOverlays,
    toast: toast,
    renderProfile: renderProfile,
    renderGallery: renderGallery,
    renderCommunityFeed: renderCommunityFeed,
    openCommunityComposer: openCommunityComposer,
    openAddWorkModal: openAddWorkModal,
    renderWishlist: renderWishlist,
    achievementToast: achievementToast,
    deltaE: deltaE,
    formatTime: formatTime,
    escapeHtml: escapeHtml,
    PAGE_SIZE_BOOKS: PAGE_SIZE_BOOKS,
    PAGE_SIZE_KITS: PAGE_SIZE_KITS
  };
  restoreCloudAuthInBackground();
})();
