"use strict";

const CACHE_NAME = "kolorium-static-v43";
const APP_ASSETS = ["./", "./index.html", "./privacy.html", "./terms.html", "./style.css", "./db.js", "./i18n.js", "./cloud.js", "./js/ui-core.js", "./js/ui-books.js", "./js/ui-kits.js", "./js/ui-picker.js", "./manifest.json"];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(APP_ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (cacheNames) {
      return Promise.all(cacheNames.map(function (cacheName) {
        if (cacheName !== CACHE_NAME && cacheName.indexOf("kolorium-") === 0) {
          return caches.delete(cacheName);
        }
        return Promise.resolve();
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then(function (cachedResponse) {
      if (cachedResponse) return cachedResponse;
      return fetch(request).then(function (response) {
        if (response && response.ok) {
          const responseCopy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(request, responseCopy);
          });
        }
        return response;
      }).catch(function (error) {
        if (request.mode === "navigate") {
          return caches.match("./index.html").then(function (offlinePage) {
            if (offlinePage) return offlinePage;
            throw error;
          });
        }
        throw error;
      });
    })
  );
});
