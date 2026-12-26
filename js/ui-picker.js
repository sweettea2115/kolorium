(function () {
  "use strict";

  const core = window.uiCore;
  const db = window.KoloriumDB;

  const dropzone = core.getEl("picker-dropzone");
  const pickerFile = core.getEl("picker-file");
  const pickerCanvasWrap = core.getEl("picker-canvas-wrap");
  const pickerCanvas = core.getEl("picker-canvas");
  const pickerCrosshair = core.getEl("picker-crosshair");
  const pickerSwatch = core.getEl("picker-swatch");
  const pickerHex = core.getEl("picker-hex");
  const pickerFeedback = core.getEl("picker-feedback");
  const pickerMatches = core.getEl("picker-matches");
  const scopeOwned = core.getEl("picker-scope-owned");
  const pickerDisclaimer = core.getEl("picker-color-disclaimer");

  let currentImage = null;
  let canvasCtx = null;
  let pendingImageUrl = null;
  let imageLoadToken = 0;

  const imageActions = document.createElement("div");
  imageActions.id = "picker-image-actions";
  imageActions.className = "picker-image-actions";
  imageActions.hidden = true;

  const replaceImageButton = document.createElement("button");
  replaceImageButton.id = "btn-picker-replace-image";
  replaceImageButton.className = "secondary-button";
  replaceImageButton.type = "button";
  replaceImageButton.textContent = "📷 Загрузить другое";

  const clearImageButton = document.createElement("button");
  clearImageButton.id = "btn-picker-clear-image";
  clearImageButton.className = "secondary-button";
  clearImageButton.type = "button";
  clearImageButton.textContent = "✕ Убрать фото";

  imageActions.append(replaceImageButton, clearImageButton);
  pickerCanvasWrap.insertAdjacentElement("afterend", imageActions);
  pickerMatches.hidden = true;
  pickerDisclaimer.textContent =
    "⚠️ Возможны небольшие расхождения оттенков: камера, освещение и экран искажают цвет. Для 100% точности сверяйте номер с живой бумажной выкраской.";
  pickerDisclaimer.setAttribute("role", "note");

  function revokePendingImageUrl() {
    if (pendingImageUrl && typeof URL.revokeObjectURL === "function") {
      URL.revokeObjectURL(pendingImageUrl);
    }
    pendingImageUrl = null;
  }

  function revokeImageUrl(url) {
    if (url && typeof URL.revokeObjectURL === "function") {
      URL.revokeObjectURL(url);
    }
    if (pendingImageUrl === url) pendingImageUrl = null;
  }

  function getMarkers() {
    const data = db.getState();
    let markers = data.markers;
    if (scopeOwned.checked) {
      const ownedBrands = new Set((data.ownedKits || []).concat((data.kits || []).map(function (kit) {
        return kit.brand;
      })));
      markers = markers.filter(function (m) { return ownedBrands.has(m.brand); });
    }
    return markers;
  }

  function findMatches(hex) {
    const markers = getMarkers();
    const matches = markers.map(function (m) {
      return { marker: m, delta: core.deltaE(hex, m.hex) };
    }).filter(function (item) { return item.delta < 60; });
    matches.sort(function (a, b) { return a.delta - b.delta; });
    return matches.slice(0, 5);
  }

  function accuracyBadge(delta) {
    if (delta < 3) return { label: "Точное совпадение", className: "accuracy-exact" };
    if (delta <= 8) return { label: "Близкий тон", className: "accuracy-close" };
    return { label: "Примерный", className: "accuracy-approx" };
  }

  function renderMatches(hex) {
    const matches = findMatches(hex);
    pickerMatches.innerHTML = "";
    pickerMatches.hidden = false;
    if (matches.length === 0) {
      pickerMatches.innerHTML = '<p style="color:var(--text-secondary);font-size:12px;">Совпадений не найдено</p>';
      return;
    }
    matches.forEach(function (item) {
      const m = item.marker;
      const badge = accuracyBadge(item.delta);
      const row = document.createElement("div");
      row.className = "picker-match";
      row.innerHTML = `
        <div class="picker-match-swatch" style="background:${m.hex};"></div>
        <div class="picker-match-info"><strong>${core.escapeHtml(m.code)} · ΔE ${item.delta.toFixed(1)}</strong><span>${core.escapeHtml(m.brand)} · ${core.escapeHtml(m.name)}</span><span class="accuracy-badge ${badge.className}">${badge.label}</span></div>
        <button type="button" style="min-height:34px;padding:0 8px;border:0;border-radius:8px;background:var(--accent);color:#fff;cursor:pointer;font-size:9px;font-weight:700;">Добавить</button>
      `;
      row.querySelector("button").addEventListener("click", function () {
        const data = db.getState();
        const ownedBrands = new Set(data.ownedKits || []);
        if (!ownedBrands.has(m.brand)) {
          try {
            db.updateOwnedKits([m.brand], false);
            core.renderProfile();
            core.toast("Набор " + m.brand + " добавлен в коллекцию");
          } catch (error) {
            console.error("Could not add the matched marker brand to the collection.", error);
            core.toast(error.message, "error");
          }
        } else {
          core.toast("Этот маркер уже доступен в вашей коллекции");
        }
      });
      pickerMatches.appendChild(row);
    });
  }

  function setSampleColor(hex) {
    const normalizedHex = hex.toUpperCase();
    pickerSwatch.style.background = normalizedHex;
    pickerHex.textContent = normalizedHex;
    renderMatches(normalizedHex);
  }

  function resetSample() {
    pickerSwatch.style.background = "";
    pickerHex.textContent = "#------";
    pickerMatches.innerHTML = "";
    pickerMatches.hidden = true;
    hideCrosshair();
  }

  function hideCrosshair() {
    pickerCrosshair.hidden = true;
    pickerCrosshair.style.display = "none";
  }

  function updateCrosshair(event) {
    if (!currentImage || pickerCanvas.hidden || pickerCanvasWrap.hidden) return;
    const canvasRect = pickerCanvas.getBoundingClientRect();
    const wrapRect = pickerCanvasWrap.getBoundingClientRect();
    const x = Math.max(18, Math.min(canvasRect.width - 18, event.clientX - canvasRect.left));
    const y = Math.max(18, Math.min(canvasRect.height - 18, event.clientY - canvasRect.top));
    pickerCrosshair.style.left = (canvasRect.left - wrapRect.left + x) + "px";
    pickerCrosshair.style.top = (canvasRect.top - wrapRect.top + y) + "px";
    pickerCrosshair.hidden = false;
    pickerCrosshair.style.display = "block";
  }

  function loadImage(file) {
    revokePendingImageUrl();
    const loadToken = ++imageLoadToken;
    resetSample();
    pickerFeedback.textContent = "";
    const url = URL.createObjectURL(file);
    pendingImageUrl = url;
    const img = new Image();
    img.onload = function () {
      if (loadToken !== imageLoadToken) {
        revokeImageUrl(url);
        return;
      }
      currentImage = img;
      pickerCanvas.width = img.naturalWidth || img.width;
      pickerCanvas.height = img.naturalHeight || img.height;
      canvasCtx = pickerCanvas.getContext("2d", { willReadFrequently: true });
      canvasCtx.drawImage(img, 0, 0);
      dropzone.hidden = true;
      pickerCanvasWrap.hidden = false;
      pickerCanvas.hidden = false;
      hideCrosshair();
      imageActions.hidden = false;
      pickerFeedback.textContent = "";
      revokeImageUrl(url);
    };
    img.onerror = function () {
      revokeImageUrl(url);
      if (loadToken !== imageLoadToken) return;
      pickerFeedback.textContent = "Не удалось загрузить фото. Попробуйте другое изображение.";
    };
    img.src = url;
  }

  function clearImage() {
    imageLoadToken += 1;
    revokePendingImageUrl();
    currentImage = null;
    canvasCtx = null;
    pickerCanvas.width = 0;
    pickerCanvas.height = 0;
    pickerCanvasWrap.hidden = true;
    pickerCanvas.hidden = true;
    imageActions.hidden = true;
    dropzone.hidden = false;
    pickerFile.value = "";
    resetSample();
    pickerFeedback.textContent = "";
  }

  function sampleColor(x, y) {
    if (!canvasCtx || !currentImage) return;
    const rect = pickerCanvas.getBoundingClientRect();
    const scaleX = currentImage.width / rect.width;
    const scaleY = currentImage.height / rect.height;
    const px = Math.max(0, Math.min(currentImage.width - 1, Math.floor((x - rect.left) * scaleX)));
    const py = Math.max(0, Math.min(currentImage.height - 1, Math.floor((y - rect.top) * scaleY)));
    const left = Math.max(0, px - 2);
    const top = Math.max(0, py - 2);
    const right = Math.min(currentImage.width, px + 3);
    const bottom = Math.min(currentImage.height, py + 3);
    const p = canvasCtx.getImageData(left, top, right - left, bottom - top).data;
    let red = 0, green = 0, blue = 0, count = 0;
    for (let index = 0; index < p.length; index += 4) {
      red += p[index];
      green += p[index + 1];
      blue += p[index + 2];
      count++;
    }
    const average = [red, green, blue].map(function (value) {
      return Math.round(value / Math.max(1, count));
    });
    const hex = ("#" + average.map(function (v) {
      return (v < 16 ? "0" : "") + v.toString(16);
    }).join("")).toUpperCase();
    setSampleColor(hex);
    pickerFeedback.textContent = "Цвет захвачен";
  }

  dropzone.addEventListener("click", function () {
    pickerFile.click();
  });

  pickerFile.addEventListener("change", function () {
    const file = pickerFile.files && pickerFile.files[0];
    pickerFile.value = "";
    if (file) loadImage(file);
  });

  replaceImageButton.addEventListener("click", function () {
    pickerFile.click();
  });

  clearImageButton.addEventListener("click", clearImage);

  pickerCanvas.addEventListener("pointermove", updateCrosshair);
  pickerCanvas.addEventListener("pointerdown", updateCrosshair);
  pickerCanvas.addEventListener("click", function (e) {
    updateCrosshair(e);
    sampleColor(e.clientX, e.clientY);
  });

  scopeOwned.addEventListener("change", function () {
    if (pickerHex.textContent !== "#------") {
      renderMatches(pickerHex.textContent);
    }
  });

  window.uiPickerInit = function () {};
  window.uiPickerSetColor = setSampleColor;

  document.addEventListener("DOMContentLoaded", function () {
    if (!db) return;
  });
})();
