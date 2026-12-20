(function () {
  "use strict";

  const SUPABASE_URL = "https://" + "lmwnllmpuygsswkxhbzz.supabase.co/rest/v1";
  const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxtd25sbG1wdXlnc3N3a3hoYnp6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1MDU2NTksImV4cCI6MjExMzA4MTY1OX0.TSD5UjB3NEApNsEsTwioXEFpJ3zPdZOeX_EqPv5oi-M";
  const BOOSTY_URL = "https://" + "boosty.to/kolorium";
  const TELEGRAM_BOT_USERNAME = "kolorium_app_bot";
  const TELEGRAM_INVOICE_URL = "";
  const REQUEST_TIMEOUT_MS = 6000;

  function getHeaders(extraHeaders) {
    const headers = {
      apikey: SUPABASE_KEY,
      Accept: "application/json",
      "Content-Type": "application/json"
    };
    const additionalHeaders = Object.assign({}, extraHeaders || {});
    if (SUPABASE_KEY.indexOf("sb_publishable_") === 0) {
      Object.keys(additionalHeaders).forEach(function (name) {
        if (name.toLowerCase() === "authorization") delete additionalHeaders[name];
      });
    } else {
      headers.Authorization = "Bearer " + SUPABASE_KEY;
    }
    return Object.assign(headers, additionalHeaders);
  }

  function buildUrl(path) {
    return SUPABASE_URL.replace(/\/+$/, "") + "/" + String(path || "").replace(/^\/+/, "");
  }

  function notifyUnavailable(error) {
    const language = window.KoloriumI18n ? window.KoloriumI18n.currentLang : "en";
    const message = language === "ru"
      ? "Нет связи с облачной библиотекой. В России доступ к зарубежному серверу может ограничиваться — для загрузки или публикации кодов включите привычный способ обхода сети. Ваши книги, маркеры и сканер продолжают работать офлайн."
      : "Cloud server unavailable. Please check your connection and try again.";
    document.dispatchEvent(new CustomEvent("kolorium:cloud-error", {
      detail: { message: message, error: error }
    }));
  }

  function isNetworkIssue(error) {
    return !!error && (error.name === "AbortError" || error instanceof TypeError ||
      /network|fetch failed|connection/i.test(String(error.message || "")));
  }

  async function redeemOneTimePromoCode(rawCode) {
    const code = String(rawCode || "").trim().toUpperCase();
    const db = window.KoloriumDB;
    if (!db) throw new Error("Kolorium database is unavailable.");
    if (code === "KOLORIUMFAMILY") {
      return { kind: "family", state: db.activatePro(null) };
    }
    if (!code) {
      const emptyCodeError = new Error("Invalid or already-used promo code.");
      emptyCodeError.code = "PROMO_INVALID";
      throw emptyCodeError;
    }
    const encodedCode = encodeURIComponent(code);
    const rows = await request("/promo_codes?code=eq." + encodedCode + "&is_used=eq.false", {
      method: "GET"
    });
    if (!Array.isArray(rows) || !rows.length) {
      const invalidCodeError = new Error("Invalid or already-used promo code.");
      invalidCodeError.code = "PROMO_INVALID";
      throw invalidCodeError;
    }
    const planDays = Number(rows[0].plan_days);
    if (![30, 90, 180, 365].includes(planDays)) {
      throw new Error("The promo code has an invalid subscription duration.");
    }
    await request("/promo_codes?code=eq." + encodedCode + "&is_used=eq.false", {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ is_used: true, used_at: new Date().toISOString() })
    });
    return { kind: "timed", planDays: planDays, state: db.activatePro(planDays) };
  }

  async function request(path, options) {
    const controller = new AbortController();
    const timeout = window.setTimeout(function () { controller.abort(); }, REQUEST_TIMEOUT_MS);
    const settings = Object.assign({}, options || {});
    const silent = settings.silent === true;
    delete settings.silent;
    try {
      const response = await fetch(buildUrl(path), Object.assign({}, settings, {
        headers: getHeaders(settings.headers),
        signal: controller.signal
      }));
      if (!response.ok) {
        const body = await response.text();
        throw new Error("Supabase request failed (" + response.status + "): " + body.slice(0, 300));
      }

      if (response.status === 204) return null;
      return response.json();
    } catch (error) {
      if (!silent) notifyUnavailable(error);
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function compressCommunityPhoto(photoDataUrl) {
    return new Promise(function (resolve, reject) {
      if (typeof photoDataUrl !== "string" || !/^data:image\//i.test(photoDataUrl)) {
        reject(new TypeError("A valid image data URL is required."));
        return;
      }
      const image = new Image();
      image.onload = function () {
        if (!image.naturalWidth || !image.naturalHeight) {
          reject(new Error("The selected image is empty."));
          return;
        }
        const scale = Math.min(1, 640 / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Could not prepare the community photo."));
          return;
        }
        context.fillStyle = "#FFFFFF";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        try {
          resolve(canvas.toDataURL("image/jpeg", 0.72));
        } catch (error) {
          reject(error);
        }
      };
      image.onerror = function () { reject(new Error("Could not read the community photo.")); };
      image.src = photoDataUrl;
    });
  }

  function readLikedPostIds() {
    const saved = localStorage.getItem("KOLORIUM_LIKED_POSTS");
    if (!saved) return [];
    let parsed;
    try {
      parsed = JSON.parse(saved);
    } catch (error) {
      console.error("Saved liked community post IDs are malformed.", error);
      localStorage.setItem("KOLORIUM_LIKED_POSTS", "[]");
      return [];
    }
    if (!Array.isArray(parsed)) throw new TypeError("Saved liked post IDs are invalid.");
    return parsed.map(String);
  }

  function fetchCommunityPosts(limit) {
    const pageSize = limit === undefined ? 25 : Number(limit);
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
      return Promise.reject(new TypeError("Community post limit must be between 1 and 100."));
    }
    const query = new URLSearchParams({
      select: "*",
      is_hidden: "eq.false",
      order: "created_at.desc",
      limit: String(pageSize)
    });
    return request("/community_posts?" + query.toString(), { method: "GET" });
  }

  async function createCommunityPost(post) {
    const data = post || {};
    const authorName = String(data.authorName || "").trim();
    const bookTitle = String(data.bookTitle || "").trim();
    const pageNumber = Number(data.pageNumber);
    if (!authorName || authorName.length > 80 || !bookTitle || bookTitle.length > 120 ||
        !Number.isInteger(pageNumber) || pageNumber < 1 || !Array.isArray(data.markersUsed) ||
        typeof data.caption !== "string" || data.caption.length > 500) {
      throw new TypeError("Community post details are invalid.");
    }
    const photoDataUrl = await compressCommunityPhoto(data.photoDataUrl);
    const markersUsed = data.markersUsed.map(function (marker) {
      return String(marker || "").trim().slice(0, 80);
    }).filter(Boolean).slice(0, 40);
    return request("/community_posts", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        author_name: authorName,
        book_title: bookTitle,
        page_number: pageNumber,
        markers_used: markersUsed,
        caption: data.caption.trim().slice(0, 500),
        photo_data_url: photoDataUrl,
        likes_count: 0,
        reports: 0,
        is_hidden: false
      })
    });
  }

  function isCommunityPostLiked(postId) {
    return readLikedPostIds().indexOf(String(postId)) !== -1;
  }

  async function toggleLikeCommunityPost(postId, newLikesCount) {
    const id = String(postId || "").trim();
    const count = Number(newLikesCount);
    if (!id || !Number.isInteger(count) || count < 0) {
      throw new TypeError("Community post ID and like count are invalid.");
    }
    const likedIds = readLikedPostIds();
    const wasLiked = likedIds.indexOf(id) !== -1;
    const updatedIds = wasLiked
      ? likedIds.filter(function (likedId) { return likedId !== id; })
      : likedIds.concat([id]);
    localStorage.setItem("KOLORIUM_LIKED_POSTS", JSON.stringify(updatedIds));
    try {
      await request("/community_posts?" + new URLSearchParams({ id: "eq." + id }).toString(), {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ likes_count: count })
      });
    } catch (error) {
      localStorage.setItem("KOLORIUM_LIKED_POSTS", JSON.stringify(likedIds));
      throw error;
    }
    return { liked: !wasLiked, likesCount: count };
  }

  function fetchPostComments(postId) {
    const query = new URLSearchParams({
      select: "*",
      post_id: "eq." + String(postId || ""),
      order: "created_at.asc"
    });
    return request("/community_comments?" + query.toString(), { method: "GET" });
  }

  function addPostComment(postId, authorName, body) {
    const cleanPostId = String(postId || "").trim();
    const cleanAuthor = String(authorName || "").trim();
    const cleanBody = String(body || "").trim();
    if (!cleanPostId || !cleanAuthor || cleanAuthor.length > 80 || !cleanBody || cleanBody.length > 500) {
      return Promise.reject(new TypeError("Comment details are invalid."));
    }
    return request("/community_comments", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        post_id: cleanPostId,
        author_name: cleanAuthor,
        body: cleanBody
      })
    });
  }

  function reportCommunityPost(postId, currentReports) {
    const id = String(postId || "").trim();
    const reports = Number(currentReports);
    if (!id || !Number.isInteger(reports) || reports < 0) {
      return Promise.reject(new TypeError("Community post ID and report count are invalid."));
    }
    const nextReports = reports + 1;
    return request("/community_posts?" + new URLSearchParams({ id: "eq." + id }).toString(), {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ reports: nextReports, is_hidden: nextReports >= 3 })
    });
  }

  function publishSharedPage(bookTitle, pageNumber, colorCodes) {
    if (typeof bookTitle !== "string" || !bookTitle.trim() ||
        !Number.isInteger(Number(pageNumber)) || Number(pageNumber) < 1 ||
        !Array.isArray(colorCodes)) {
      return Promise.reject(new TypeError("Invalid shared page data."));
    }
    const safeCodes = colorCodes.filter(function (item) {
      return item && typeof item.symbol === "string" &&
        typeof item.hex === "string" && /^#[0-9a-f]{6}$/i.test(item.hex);
    }).map(function (item) {
      return { symbol: item.symbol.slice(0, 12), hex: item.hex.toUpperCase() };
    });
    return request("/shared_pages", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        book_title: bookTitle.slice(0, 120),
        page_number: Number(pageNumber),
        color_codes: safeCodes,
        reports: 0
      })
    });
  }

  function fetchSharedPages(bookTitle, pageNumber) {
    const query = new URLSearchParams({
      select: "*",
      book_title: "eq." + String(bookTitle || ""),
      page_number: "eq." + String(Number(pageNumber))
    });
    return request("/shared_pages?" + query.toString(), { method: "GET" });
  }

  function reportSharedPage(rowId, currentReports) {
    if (rowId === undefined || rowId === null || String(rowId).trim() === "") {
      return Promise.reject(new TypeError("Shared page id is required."));
    }
    const query = new URLSearchParams({ id: "eq." + String(rowId) });
    return request("/shared_pages?" + query.toString(), {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ reports: Math.max(0, Number(currentReports) || 0) + 1 })
    });
  }

  function syncRemoteCatalog() {
    const db = window.KoloriumDB;
    if (!db) return Promise.resolve(false);
    const books = request("/cloud_books?select=*", { method: "GET", silent: true }).then(function (rows) {
      if (Array.isArray(rows)) {
        db.mergeRemoteCatalogBooks(rows.map(function (row) {
          return Object.assign({}, row || {}, {
            coverUrl: row && (row.cover_url || row.coverUrl) || ""
          });
        }));
      }
    });
    const markers = request("/cloud_markers?select=*", { method: "GET", silent: true }).then(function (rows) {
      if (Array.isArray(rows)) {
        db.mergeRemoteCatalogMarkers(rows.map(function (row) {
          return Object.assign({}, row || {}, {
            name: row && (row.name || row.name_ru) || ""
          });
        }));
      }
    });
    return Promise.allSettled([books, markers]).then(function (results) {
      results.forEach(function (result) {
        if (result.status === "rejected") {
          console.warn("[KoloriumCloud]", "Could not sync remote catalog data.", result.reason);
        }
      });
      return results.some(function (result) { return result.status === "fulfilled"; });
    });
  }

  function telegramPlanUrl(selectedProPlan) {
    return "https://t.me/" + TELEGRAM_BOT_USERNAME + "?start=pro_" + selectedProPlan;
  }

  window.KoloriumCloud = {
    SUPABASE_URL: SUPABASE_URL,
    BOOSTY_URL: BOOSTY_URL,
    isNetworkIssue: isNetworkIssue,
    redeemOneTimePromoCode: redeemOneTimePromoCode,
    publishSharedPage: publishSharedPage,
    fetchSharedPages: fetchSharedPages,
    reportSharedPage: reportSharedPage,
    fetchCommunityPosts: fetchCommunityPosts,
    createCommunityPost: createCommunityPost,
    isCommunityPostLiked: isCommunityPostLiked,
    toggleLikeCommunityPost: toggleLikeCommunityPost,
    fetchPostComments: fetchPostComments,
    addPostComment: addPostComment,
    reportCommunityPost: reportCommunityPost,
    syncRemoteCatalog: syncRemoteCatalog,
    telegramPlanUrl: telegramPlanUrl,
    openTelegramPayment: function (selectedProPlan, invoiceUrl) {
      const webApp = window.Telegram && window.Telegram.WebApp;
      const url = telegramPlanUrl(selectedProPlan);
      if (webApp && invoiceUrl && typeof webApp.openInvoice === "function") {
        webApp.openInvoice(invoiceUrl);
      } else if (webApp && typeof webApp.openTelegramLink === "function") {
        webApp.openTelegramLink(url);
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    },
    openBoosty: function () {
      const webApp = window.Telegram && window.Telegram.WebApp;
      if (webApp && typeof webApp.openLink === "function") webApp.openLink(BOOSTY_URL);
      else window.open(BOOSTY_URL, "_blank", "noopener,noreferrer");
    },
    TELEGRAM_INVOICE_URL: TELEGRAM_INVOICE_URL
  };
})();
