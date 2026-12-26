(function () {
  "use strict";

  const SUPABASE_URL = "https://" + "lmwnllmpuygsswkxhbzz.supabase.co/rest/v1";
  const SUPABASE_BASE = SUPABASE_URL.replace(/\/rest\/v1\/?$/, "");
  const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxtd25sbG1wdXlnc3N3a3hoYnp6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1MDU2NTksImV4cCI6MjExMzA4MTY1OX0.TSD5UjB3NEApNsEsTwioXEFpJ3zPdZOeX_EqPv5oi-M";
  const BOOSTY_URL = "https://" + "boosty.to/kolorium";
  const TELEGRAM_BOT_USERNAME = "kolorium_app_bot";
  const YANDEX_CLIENT_ID = "851d671c5e61452cbc39fdee60c4a087";
  const AUTH_REDIRECT_URL = window.location.hostname === "localhost"
    ? "http://localhost" : "https://" + "sweettea2115.github.io/kolorium/";
  const TELEGRAM_INVOICE_URL = "";
  const REQUEST_TIMEOUT_MS = 6000;
  const AUTH_SESSION_KEY = "KOLORIUM_AUTH_SESSION";

  function getHeaders(extraHeaders) {
    const headers = {
      apikey: SUPABASE_KEY,
      Accept: "application/json",
      "Content-Type": "application/json"
    };
    const additionalHeaders = Object.assign({}, extraHeaders || {});
    if (SUPABASE_KEY.indexOf("sb_publishable_") === 0) {
      Object.keys(additionalHeaders).forEach(function (name) {
        if (name.toLowerCase() === "authorization" &&
            additionalHeaders[name] === SUPABASE_KEY) delete additionalHeaders[name];
      });
    } else {
      headers.Authorization = "Bearer " + SUPABASE_KEY;
    }
    return Object.assign(headers, additionalHeaders);
  }

  async function getAuthenticatedHeaders(extraHeaders) {
    const isRussian = window.KoloriumI18n && window.KoloriumI18n.currentLang === "ru";
    const signInMessage = isRussian
      ? "Войдите в аккаунт, чтобы отправлять данные в сообщество."
      : "Sign in to use community features.";
    const expiredMessage = isRussian
      ? "Срок действия входа истёк. Войдите снова."
      : "Your sign-in expired. Sign in again.";
    let session = readAuthSession();
    if (!session) throw new Error(signInMessage);
    if (session.expires_at && session.expires_at <= Date.now()) {
      if (!session.refresh_token) {
        throw new Error(expiredMessage);
      }
      session = await authRequest("token?grant_type=refresh_token", {
        method: "POST",
        body: JSON.stringify({ refresh_token: session.refresh_token })
      });
      saveAuthSession(session);
      session = readAuthSession();
    }
    if (!session || !session.access_token || (session.expires_at && session.expires_at <= Date.now())) {
      throw new Error(expiredMessage);
    }
    return Object.assign({}, extraHeaders || {}, {
      Authorization: "Bearer " + session.access_token
    });
  }

  function buildUrl(path) {
    return SUPABASE_URL.replace(/\/+$/, "") + "/" + String(path || "").replace(/^\/+/, "");
  }

  function readAuthSession() {
    let raw;
    try {
      raw = localStorage.getItem(AUTH_SESSION_KEY);
    } catch (error) {
      console.warn("Could not read the Kolorium auth session.", error);
      return null;
    }
    if (!raw) return null;
    try {
      const session = JSON.parse(raw);
      return session && typeof session.access_token === "string" ? session : null;
    } catch (error) {
      console.error("Saved Kolorium auth session is malformed.", error);
      localStorage.removeItem(AUTH_SESSION_KEY);
      return null;
    }
  }

  function saveAuthSession(session) {
    if (!session || typeof session.access_token !== "string") {
      throw new TypeError("An access token is required to save the auth session.");
    }
    let expiresAt = Number(session.expires_at) || 0;
    if (expiresAt > 0 && expiresAt < 1000000000000) expiresAt *= 1000;
    if (!expiresAt && Number(session.expires_in) > 0) expiresAt = Date.now() + Number(session.expires_in) * 1000;
    localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({
      access_token: session.access_token,
      refresh_token: typeof session.refresh_token === "string" ? session.refresh_token : "",
      expires_at: expiresAt
    }));
  }

  async function authRequest(path, options, accessToken) {
    const controller = new AbortController();
    const timeout = window.setTimeout(function () { controller.abort(); }, REQUEST_TIMEOUT_MS);
    const settings = Object.assign({}, options || {});
    const headers = getHeaders(settings.headers);
    if (accessToken) headers.Authorization = "Bearer " + accessToken;
    try {
      const response = await fetch(SUPABASE_BASE + "/auth/v1/" + String(path || "").replace(/^\/+/, ""), {
        method: settings.method || "GET",
        headers: headers,
        body: settings.body,
        signal: controller.signal
      });
      const body = await response.text();
      let payload = null;
      if (body) {
        try {
          payload = JSON.parse(body);
        } catch (error) {
          throw new Error("Supabase authentication returned an invalid response.");
        }
      }
      if (!response.ok) {
        throw new Error(payload && (payload.msg || payload.message || payload.error_description) ||
          "Authentication request failed (" + response.status + ").");
      }
      return payload;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function sendEmailMagicLink(email) {
    const address = String(email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      return Promise.reject(new TypeError("Enter a valid email address."));
    }
    return authRequest("otp?redirect_to=" + encodeURIComponent(AUTH_REDIRECT_URL), {
      method: "POST",
      body: JSON.stringify({ email: address, create_user: true })
    });
  }

  async function getAuthUser(accessToken) {
    return authRequest("user", {}, accessToken);
  }

  async function getExistingAuthUser() {
    let session = readAuthSession();
    if (!session) return null;
    if (session.expires_at && session.expires_at <= Date.now() && session.refresh_token) {
      session = await authRequest("token?grant_type=refresh_token", {
        method: "POST",
        body: JSON.stringify({ refresh_token: session.refresh_token })
      });
      saveAuthSession(session);
      session = readAuthSession();
    }
    const user = await getAuthUser(session.access_token);
    return { user: user, session: session };
  }

  async function completeOAuthCallback() {
    const hash = window.location.hash.replace(/^#/, "");
    const values = new URLSearchParams(hash);
    const accessToken = values.get("access_token");
    const authError = values.get("error_description") || values.get("error");
    if (!accessToken && !authError) return null;
    window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
    if (authError) throw new Error(authError);
    const expiresIn = Number(values.get("expires_in")) || 3600;
    const session = {
      access_token: accessToken,
      refresh_token: values.get("refresh_token") || "",
      expires_at: Date.now() + expiresIn * 1000
    };
    saveAuthSession(session);
    const user = await getAuthUser(accessToken);
    return { user: user, session: session };
  }

  function clearAuthSession() {
    localStorage.removeItem(AUTH_SESSION_KEY);
  }

  function hasAuthSession() {
    return !!readAuthSession();
  }

  async function syncUserSave(db) {
    let session = readAuthSession();
    if (session && session.expires_at && session.expires_at <= Date.now() && session.refresh_token) {
      session = await authRequest("token?grant_type=refresh_token", {
        method: "POST",
        body: JSON.stringify({ refresh_token: session.refresh_token })
      });
      saveAuthSession(session);
      session = readAuthSession();
    }
    const state = db && db.getState();
    const user = state && state.authUser;
    if (!session || !user || !user.id) throw new Error("Sign in before syncing your Kolorium progress.");
    if (session.expires_at && session.expires_at <= Date.now()) {
      throw new Error("Your sign-in expired. Sign in again to sync your progress.");
    }
    const query = new URLSearchParams({
      select: "save_data,updated_at",
      user_id: "eq." + user.id,
      limit: "1"
    });
    const rows = await request("/user_cloud_saves?" + query.toString(), {
      method: "GET",
      headers: { Authorization: "Bearer " + session.access_token }
    });
    const cloudRow = Array.isArray(rows) ? rows[0] : null;
    const cloudSave = cloudRow && cloudRow.save_data;
    const localDate = Date.parse(state.lastModified || "") || 0;
    const cloudDate = cloudSave && (Date.parse(cloudSave.lastModified || "") ||
      Date.parse(cloudRow.updated_at || "")) || 0;
    if (cloudSave && cloudDate > localDate) {
      const restored = db.restoreCloudSave(cloudSave);
      return { direction: "downloaded", state: restored };
    }
    await request("/user_cloud_saves?on_conflict=user_id", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + session.access_token,
        Prefer: "resolution=merge-duplicates,return=minimal"
      },
      body: JSON.stringify({ user_key: user.id, user_id: user.id, save_data: state })
    });
    return { direction: "uploaded", state: state };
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
    let result;
    try {
      result = await request("/rpc/redeem_promo_code", {
        method: "POST",
        body: JSON.stringify({ p_code: code })
      });
    } catch (error) {
      if (/P0001|Invalid or already-used promo code/i.test(String(error.message || ""))) {
        error.code = "PROMO_INVALID";
      }
      throw error;
    }
    const planDays = Number(result);
    if (![30, 90, 180, 365].includes(planDays)) {
      throw new Error("The promo code has an invalid subscription duration.");
    }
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
        const error = new Error("Supabase request failed (" + response.status + "): " + body.slice(0, 300));
        if (/P0001/.test(body)) error.code = "PROMO_INVALID";
        throw error;
      }

      if (response.status === 204) return null;
      return response.json();
    } catch (error) {
      if (!silent && error.code !== "PROMO_INVALID") notifyUnavailable(error);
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

  function fetchMonthlyCommunityDigest() {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const query = new URLSearchParams({
      select: "created_at,markers_used",
      is_hidden: "eq.false",
      created_at: "gte." + monthStart,
      order: "created_at.desc",
      limit: "1000"
    });
    return request("/community_posts?" + query.toString(), { method: "GET" });
  }

  async function createCommunityPost(post) {
    const data = post || {};
    const authorName = String(data.authorName || "").trim();
    const bookTitle = String(data.bookTitle || "").trim();
    const pageNumber = Number(data.pageNumber);
    const authorAvatar = String(data.authorAvatar || "");
    if (!authorName || authorName.length > 80 || !bookTitle || bookTitle.length > 120 ||
        !Number.isInteger(pageNumber) || pageNumber < 1 || !Array.isArray(data.markersUsed) ||
        typeof data.caption !== "string" || data.caption.length > 500 ||
        (authorAvatar && (authorAvatar.length > 50000 ||
          !/^(?:palette|marker|brush|fox|cat|star|data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2})$/i.test(authorAvatar)))) {
      throw new TypeError("Community post details are invalid.");
    }
    const photoDataUrl = await compressCommunityPhoto(data.photoDataUrl);
    const markersUsed = data.markersUsed.map(function (marker) {
      return String(marker || "").trim().slice(0, 80);
    }).filter(Boolean).slice(0, 40);
    return request("/community_posts", {
      method: "POST",
      headers: await getAuthenticatedHeaders({ Prefer: "return=representation" }),
      body: JSON.stringify({
        author_name: authorName,
        author_avatar: authorAvatar || null,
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

  async function toggleLikeCommunityPost(postId) {
    const id = String(postId || "").trim();
    if (!id) {
      throw new TypeError("Community post ID is invalid.");
    }
    const likedIds = readLikedPostIds();
    const wasLiked = likedIds.indexOf(id) !== -1;
    const updatedIds = wasLiked
      ? likedIds.filter(function (likedId) { return likedId !== id; })
      : likedIds.concat([id]);
    localStorage.setItem("KOLORIUM_LIKED_POSTS", JSON.stringify(updatedIds));
    let result;
    try {
      result = await request("/rpc/toggle_community_post_like", {
        method: "POST",
        headers: await getAuthenticatedHeaders(),
        body: JSON.stringify({ p_post_id: id })
      });
    } catch (error) {
      localStorage.setItem("KOLORIUM_LIKED_POSTS", JSON.stringify(likedIds));
      throw error;
    }
    const liked = !!(result && result.liked);
    const likesCount = Number(result && result.likes_count);
    if (!Number.isInteger(likesCount) || likesCount < 0) {
      throw new Error("The community like response is invalid.");
    }
    const confirmedIds = liked
      ? (wasLiked ? likedIds : likedIds.concat([id]))
      : likedIds.filter(function (likedId) { return likedId !== id; });
    if (confirmedIds.length !== updatedIds.length ||
        confirmedIds.some(function (likedId, index) { return likedId !== updatedIds[index]; })) {
      localStorage.setItem("KOLORIUM_LIKED_POSTS", JSON.stringify(confirmedIds));
    }
    return { liked: liked, likesCount: likesCount };
  }

  function fetchPostComments(postId) {
    const query = new URLSearchParams({
      select: "*",
      post_id: "eq." + String(postId || ""),
      order: "created_at.asc"
    });
    return request("/community_comments?" + query.toString(), { method: "GET" });
  }

  async function addPostComment(postId, authorName, body) {
    const cleanPostId = String(postId || "").trim();
    const cleanAuthor = String(authorName || "").trim();
    const cleanBody = String(body || "").trim();
    if (!cleanPostId || !cleanAuthor || cleanAuthor.length > 80 || !cleanBody || cleanBody.length > 500) {
      return Promise.reject(new TypeError("Comment details are invalid."));
    }
    return request("/community_comments", {
      method: "POST",
      headers: await getAuthenticatedHeaders({ Prefer: "return=representation" }),
      body: JSON.stringify({
        post_id: cleanPostId,
        author_name: cleanAuthor,
        body: cleanBody
      })
    });
  }

  async function reportCommunityPost(postId) {
    const id = String(postId || "").trim();
    if (!id) {
      throw new TypeError("Community post ID is invalid.");
    }
    return request("/rpc/report_community_post", {
      method: "POST",
      headers: await getAuthenticatedHeaders(),
      body: JSON.stringify({ p_post_id: id })
    });
  }

  async function publishSharedPage(bookTitle, pageNumber, colorCodes) {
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
      headers: await getAuthenticatedHeaders({ Prefer: "return=representation" }),
      body: JSON.stringify({
        book_title: bookTitle.slice(0, 120),
        page_number: Number(pageNumber),
        color_codes: safeCodes,
        reports: 0
      })
    });
  }

  async function shareCommunityPagePalette(payload) {
    const bookId = String(payload && payload.bookId || "").trim();
    const bookTitle = String(payload && payload.bookTitle || "").trim();
    const pageNumber = Number(payload && payload.pageNumber);
    const colorCodes = Array.isArray(payload && payload.colorCodes) ? payload.colorCodes : [];
    if (!bookId || !bookTitle || !Number.isInteger(pageNumber) || pageNumber < 1) {
      return Promise.reject(new TypeError("Некорректные данные палитры страницы."));
    }
    const safeCodes = colorCodes.filter(function (item) {
      return item && typeof item.symbol === "string" && /^#[0-9a-f]{6}$/i.test(String(item.hex || ""));
    }).map(function (item) {
      return { symbol: String(item.symbol).slice(0, 12), hex: String(item.hex).toUpperCase() };
    });
    return request("/community_page_palettes", {
      method: "POST",
      headers: await getAuthenticatedHeaders({ Prefer: "return=representation" }),
      body: JSON.stringify({
        book_id: bookId,
        book_title: bookTitle.slice(0, 120),
        page_number: pageNumber,
        symbols: safeCodes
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

  async function reportSharedPage(rowId) {
    if (rowId === undefined || rowId === null || String(rowId).trim() === "") {
      throw new TypeError("Shared page id is required.");
    }
    return request("/rpc/report_shared_page", {
      method: "POST",
      headers: await getAuthenticatedHeaders(),
      body: JSON.stringify({ p_page_id: String(rowId) })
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
    SUPABASE_BASE: SUPABASE_BASE,
    YANDEX_CLIENT_ID: YANDEX_CLIENT_ID,
    AUTH_REDIRECT_URL: AUTH_REDIRECT_URL,
    BOOSTY_URL: BOOSTY_URL,
    sendEmailMagicLink: sendEmailMagicLink,
    getExistingAuthUser: getExistingAuthUser,
    completeOAuthCallback: completeOAuthCallback,
    clearAuthSession: clearAuthSession,
    hasAuthSession: hasAuthSession,
    syncUserSave: syncUserSave,
    isNetworkIssue: isNetworkIssue,
    redeemOneTimePromoCode: redeemOneTimePromoCode,
    publishSharedPage: publishSharedPage,
    shareCommunityPagePalette: shareCommunityPagePalette,
    fetchSharedPages: fetchSharedPages,
    reportSharedPage: reportSharedPage,
    fetchCommunityPosts: fetchCommunityPosts,
    fetchMonthlyCommunityDigest: fetchMonthlyCommunityDigest,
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
