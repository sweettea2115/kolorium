(function () {
  "use strict";

  const core = window.uiCore;
  const db = window.KoloriumDB;
  const PAGE_SIZE = core.PAGE_SIZE_KITS;

  const ownedKitsGrid = core.getEl("owned-kits-grid");
  const ownedKitsEmpty = core.getEl("owned-kits-empty");
  const openAddKitBtn = core.getEl("btn-add-kit") || core.getEl("btn-open-add-kit");
  const openAddKitFromProfile = core.getEl("btn-open-add-kit-from-profile");
  const addKitSheet = core.getEl("bottom-sheet-add-kit");
  const brandCatalogSheet = core.getEl("bottom-sheet-brand-catalog");
  const kitBoxesSheet = core.getEl("bottom-sheet-kit-boxes");
  const kitDetailSheet = core.getEl("bottom-sheet-kit-detail");
  const kitBoxesGrid = core.getEl("kit-boxes-grid");
  const kitDetailGrid = core.getEl("kit-detail-swatch-grid");
  const kitDetailTitle = core.getEl("kit-detail-title");
  const kitBoxesBrandTitle = core.getEl("kit-boxes-brand-title");
  const kitFeedback = core.getEl("kit-feedback");
  const brandGrid = core.getEl("brand-rainbow-grid");
  const kitBrandSelect = core.getEl("kit-brand-select");
  const markerBrandSelect = core.getEl("custom-marker-brand");
  const markerNewBrand = core.getEl("custom-marker-new-brand");
  const kitPackSizes = core.getEl("kit-pack-sizes");
  const kitBrandShadeCount = core.getEl("kit-brand-shade-count");
  const formAddKit = core.getEl("form-add-kit");
  const kitDetailFeedback = core.getEl("kit-detail-feedback");
  const formAddMarker = core.getEl("form-add-marker");

  let brandKitCache = new Map();
  let currentKitBrand = null;
  let selectedKitSize = 0;

  function getBrandShadeCount(data, brand) {
    return data.markers.filter(function (marker) {
      return marker.brand === brand && String(marker.id || "").indexOf("marker-custom-") !== 0;
    }).length;
  }

  function getAvailableBrands(data) {
    return data.brands.filter(function (brand) {
      return getBrandShadeCount(data, brand) > 0;
    });
  }

  function renderOwnedKits() {
    const data = db.getState();
    const kits = data.kits.slice();
    ownedKitsGrid.innerHTML = "";

    if (kits.length === 0) {
      ownedKitsEmpty.hidden = false;
      return;
    }
    ownedKitsEmpty.hidden = true;

    kits.forEach(function (kit) {
      const brandMarkers = data.markers.filter(function (m) { return m.brand === kit.brand && String(m.id || "").indexOf("marker-custom-") !== 0; });
      const owned = brandMarkers.slice(0, kit.size);
      const avgHex = owned.length ? averageHex(owned.map(function (m) { return m.hex; })) : "#D9CEBB";
      const card = document.createElement("div");
      card.className = "owned-kit-card";
      card.innerHTML = `
        <div class="kit-cover-preview" style="background:${avgHex};">
          <div class="kit-cover-label">${kit.brand} ${kit.size}</div>
        </div>
        <strong>${core.escapeHtml(kit.title)}</strong>
        <span>${kit.brand} · ${kit.size} цветов</span>
        <div class="owned-kit-card-actions">
          <button type="button" class="secondary-button" data-action="open" data-kit-id="${kit.id}" style="flex:1;font-size:11px;padding:6px 8px;">Открыть</button>
          <button type="button" class="secondary-button" data-action="wishlist" data-kit-id="${kit.id}" style="font-size:18px;padding:0;width:36px;height:36px;display:grid;place-items:center;">🛒</button>
        </div>
      `;
      card.querySelector("[data-action='open']").addEventListener("click", function () {
        openKitDetail(kit.id);
      });
      card.querySelector("[data-action='wishlist']").addEventListener("click", function () {
        core.toast("В вишлист");
      });
      ownedKitsGrid.appendChild(card);
    });
  }

  function averageHex(hexes) {
    if (!hexes.length) return "#D9CEBB";
    let r = 0, g = 0, b = 0;
    hexes.forEach(function (h) {
      const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h);
      if (m) { r += parseInt(m[1], 16); g += parseInt(m[2], 16); b += parseInt(m[3], 16); }
    });
    const n = hexes.length;
    const toHex = function (v) { return (v < 16 ? "0" : "") + Math.round(v / n).toString(16); };
    return "#" + toHex(r) + toHex(g) + toHex(b);
  }

  function openKitDetail(kitId) {
    const data = db.getState();
    const kit = data.kits.find(function (k) { return k.id === kitId; });
    if (!kit) return;
    kitDetailTitle.textContent = kit.title === kit.brand + " " + kit.size
      ? kit.brand + " · " + kit.size + " оттенков"
      : kit.title + " (" + kit.size + " оттенков)";
    kitDetailGrid.innerHTML = "";
    const brandMarkers = data.markers.filter(function (m) { return m.brand === kit.brand && String(m.id || "").indexOf("marker-custom-") !== 0; });
    const owned = brandMarkers.slice(0, kit.size);
    owned.forEach(function (marker) {
      const cell = document.createElement("div");
      cell.className = "kit-swatch-cell";
      const hex = normalizeMarkerHex(marker.hex);
      const contrastColor = getMarkerCodeTextColor(hex);
      const shadeName = stripMarkerCode(marker.name, marker.code);
      cell.innerHTML = `
        <div class="kit-swatch-cap${marker.isDry ? " is-dry" : ""}" style="background:${hex};" title="${core.escapeHtml(marker.code)} ${core.escapeHtml(shadeName)}">
          <strong class="kit-swatch-code" style="color:${contrastColor};">${core.escapeHtml(marker.code)}</strong>
          <button class="kit-swatch-edit" type="button" data-action="edit" data-marker-id="${core.escapeHtml(marker.id)}" aria-label="Изменить маркер ${core.escapeHtml(marker.code)}">✏️</button>
        </div>
        <div class="kit-swatch-name" title="${core.escapeHtml(shadeName)}">${core.escapeHtml(shadeName)}</div>
        <button class="kit-swatch-dry-button" type="button" data-action="dry" aria-pressed="${marker.isDry ? "true" : "false"}">${marker.isDry ? "Засох 🛒" : "В наличии ✓"}</button>
      `;
      cell.querySelector("[data-action='dry']").addEventListener("click", function (e) {
        e.stopPropagation();
        try {
          db.toggleMarkerDry(marker.id);
          core.renderProfile();
          renderKitDetailCell(cell, marker);
        } catch (error) {
          console.error("Could not update marker condition.", error);
          core.toast(error.message, "error");
        }
      });
      cell.querySelector("[data-action='edit']").addEventListener("click", function (e) {
        e.stopPropagation();
        core.state.editingMarkerId = marker.id;
        core.openModal("modal-add-marker");
        populateMarkerForm(marker);
      });
      kitDetailGrid.appendChild(cell);
    });
    core.openSheet("bottom-sheet-kit-detail");
  }

  function normalizeMarkerHex(value) {
    const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value || "").trim());
    if (!match) return "#cccccc";
    const digits = match[1];
    if (digits.length === 3) {
      return "#" + digits.split("").map(function (digit) { return digit + digit; }).join("").toLowerCase();
    }
    return "#" + digits.toLowerCase();
  }

  function getMarkerCodeTextColor(hex) {
    const digits = hex.slice(1);
    function linearChannel(value) {
      const channel = parseInt(value, 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
    }
    const luminance = 0.2126 * linearChannel(digits.slice(0, 2)) +
      0.7152 * linearChannel(digits.slice(2, 4)) +
      0.0722 * linearChannel(digits.slice(4, 6));
    const darkContrast = (luminance + 0.05) / 0.05;
    const lightContrast = 1.05 / (luminance + 0.05);
    return darkContrast > lightContrast ? "#1F1D1B" : "#FFFFFF";
  }

  function stripMarkerCode(name, code) {
    const shadeName = String(name || "").trim();
    const markerCode = String(code || "").trim();
    if (markerCode && shadeName.slice(0, markerCode.length).toLowerCase() === markerCode.toLowerCase() &&
        /^\s/.test(shadeName.slice(markerCode.length))) {
      return shadeName.slice(markerCode.length).trim();
    }
    return shadeName;
  }

  function renderKitDetailCell(cell, marker) {
    const cap = cell.querySelector(".kit-swatch-cap");
    cap.classList.toggle("is-dry", marker.isDry);
    const dryButton = cell.querySelector("[data-action='dry']");
    if (dryButton) {
      dryButton.setAttribute("aria-pressed", marker.isDry ? "true" : "false");
      dryButton.textContent = marker.isDry ? "Засох 🛒" : "В наличии ✓";
    }
  }

  function renderBrandCatalog() {
    brandGrid.innerHTML = "";
    const data = db.getState();
    const brands = getAvailableBrands(data).slice().sort();
    brands.forEach(function (brand) {
      const count = getBrandShadeCount(data, brand);
      const card = document.createElement("div");
      card.className = "brand-rainbow-card";
      card.innerHTML = `
        <div class="brand-rainbow-name"><strong>${core.escapeHtml(brand)}</strong><span>${count} оттенков</span></div>
        <div class="rainbow-bar" aria-hidden="true"></div>
        <div class="brand-rainbow-count">Наборы →</div>
      `;
      card.addEventListener("click", function () {
        currentKitBrand = brand;
        core.closeSheet("bottom-sheet-brand-catalog");
        openKitBoxes(brand);
      });
      brandGrid.appendChild(card);
    });
  }

  function openKitBoxes(brand) {
    kitBoxesBrandTitle.textContent = brand;
    kitBoxesGrid.innerHTML = "";
    const presets = db.getKitPresets().filter(function (p) { return p.brand === brand; });
    if (presets.length === 0) {
      kitBoxesGrid.innerHTML = '<div class="empty-list" style="grid-column:1/-1;">Нет готовых наборов для этого бренда</div>';
    } else {
      presets.forEach(function (preset) {
        const box = document.createElement("div");
        box.className = "kit-box";
        const swatches = preset.codes.slice(0, 5).map(function (code) {
          const marker = db.findMarkerByBrandCode(brand, code);
          return marker ? '<div class="kit-box-swatch" style="background:' + marker.hex + ';"></div>' : '<div class="kit-box-swatch" style="background:#ccc;"></div>';
        }).join("");
        box.innerHTML = `
          <div class="kit-box-front">
            <div class="kit-box-title">${core.escapeHtml(preset.title)}</div>
            <div class="kit-box-swatch-row">${swatches}</div>
          </div>
        `;
        box.addEventListener("click", function () {
          selectedKitSize = preset.size;
          core.closeSheet("bottom-sheet-kit-boxes");
          core.openSheet("bottom-sheet-add-kit");
          kitBrandSelect.value = brand;
          updateKitSizePills(brand);
          core.getEl("kit-title").value = preset.title;
        });
        kitBoxesGrid.appendChild(box);
      });
    }
    core.openSheet("bottom-sheet-kit-boxes");
  }

  function updateKitSizePills(brand) {
    kitPackSizes.innerHTML = "";
    const options = db.getBrandKitOptions(brand);
    kitBrandShadeCount.textContent = options.shadeCount + " оттенков доступно";
    options.sizes.forEach(function (size) {
      const pill = document.createElement("button");
      pill.className = "kit-size-pill";
      pill.textContent = size;
      pill.setAttribute("aria-pressed", size === selectedKitSize ? "true" : "false");
      pill.addEventListener("click", function () {
        selectedKitSize = size;
        updateKitSizePills(brand);
      });
      kitPackSizes.appendChild(pill);
    });
  }

  function initAddKit() {
    kitBrandSelect.innerHTML = "";
    const data = db.getState();
    getAvailableBrands(data).forEach(function (brand) {
      const opt = document.createElement("option");
      opt.value = brand;
      opt.textContent = brand;
      kitBrandSelect.appendChild(opt);
    });

    kitBrandSelect.addEventListener("change", function () {
      currentKitBrand = kitBrandSelect.value;
      selectedKitSize = 0;
      updateKitSizePills(currentKitBrand);
    });

    formAddKit.addEventListener("submit", function (e) {
      e.preventDefault();
      const brand = kitBrandSelect.value;
      const size = selectedKitSize;
      const title = core.getEl("kit-title").value.trim();
      if (!size) { kitFeedback.textContent = "Выберите размер набора"; return; }
      try {
        db.createBrandKit(brand, size, title);
        core.closeSheet("bottom-sheet-add-kit");
        formAddKit.reset();
        kitFeedback.textContent = "";
        core.toast("Набор добавлен");
        renderOwnedKits();
      } catch (err) {
        kitFeedback.textContent = err.message;
      }
    });

    [openAddKitBtn, openAddKitFromProfile].filter(Boolean).forEach(function (btn) {
      btn.addEventListener("click", function () {
        selectedKitSize = 0;
        core.openSheet("bottom-sheet-brand-catalog");
        renderBrandCatalog();
      });
    });
  }

  function populateMarkerForm(marker) {
    populateMarkerBrands();
    const brandSelect = markerBrandSelect;
    brandSelect.value = marker.brand;
    brandSelect.disabled = true;
    core.getEl("custom-marker-code").value = marker.code;
    core.getEl("custom-marker-name").value = marker.name;
    core.getEl("custom-marker-color").value = marker.hex;
    core.getEl("custom-marker-hex").value = marker.hex;
    core.getEl("modal-add-marker-title").textContent = "Редактировать маркер";
    core.getEl("btn-save-marker").textContent = "Сохранить";
    updateCustomBrandVisibility();
  }

  function populateMarkerBrands() {
    const brands = Array.from(new Set(db.getState().brands.concat(db.getState().markers.map(function (marker) {
      return marker.brand;
    })))).filter(Boolean).sort(function (left, right) {
      return left.localeCompare(right, "ru");
    });
    markerBrandSelect.innerHTML = "";
    const customOption = document.createElement("option");
    customOption.value = "__custom__";
    customOption.textContent = "Свой бренд";
    markerBrandSelect.appendChild(customOption);
    brands.forEach(function (brand) {
      const option = document.createElement("option");
      option.value = brand;
      option.textContent = brand;
      markerBrandSelect.appendChild(option);
    });
  }

  function updateCustomBrandVisibility() {
    const isCustom = markerBrandSelect.value === "__custom__";
    core.getEl("custom-marker-new-brand-label").hidden = !isCustom;
    markerNewBrand.hidden = !isCustom;
    markerNewBrand.required = isCustom;
  }

  function openMarkerForm(marker) {
    populateMarkerBrands();
    core.state.editingMarkerId = marker ? marker.id : null;
    markerBrandSelect.disabled = false;
    markerBrandSelect.value = marker ? marker.brand : "__custom__";
    core.getEl("custom-marker-code").value = marker ? marker.code : "";
    core.getEl("custom-marker-name").value = marker ? marker.name : "";
    core.getEl("custom-marker-color").value = marker ? marker.hex : "#D9776C";
    core.getEl("custom-marker-hex").value = marker ? marker.hex : "#D9776C";
    markerNewBrand.value = "";
    core.getEl("custom-marker-feedback").textContent = "";
    core.getEl("modal-add-marker-title").textContent = marker ? "Редактировать маркер" : "Добавить маркер";
    core.getEl("btn-save-marker").textContent = marker ? "Сохранить" : "Добавить";
    updateCustomBrandVisibility();
    core.openModal("modal-add-marker");
  }

  function submitMarkerForm(event) {
    event.preventDefault();
    const brandChoice = markerBrandSelect.value;
    const markerData = {
      code: core.getEl("custom-marker-code").value,
      name: core.getEl("custom-marker-name").value,
      hex: core.getEl("custom-marker-hex").value
    };
    try {
      if (core.state.editingMarkerId) {
        db.updateMarker(core.state.editingMarkerId, markerData);
      } else {
        const brand = brandChoice === "__custom__" ? db.addCustomBrand(markerNewBrand.value) : brandChoice;
        db.addCustomMarker(Object.assign({ brand: brand }, markerData));
      }
      core.state.editingMarkerId = null;
      formAddMarker.reset();
      markerBrandSelect.disabled = false;
      core.closeModal("modal-add-marker");
      core.renderProfile();
      core.toast("Маркер сохранён");
    } catch (error) {
      console.error("Could not save the marker.", error);
      core.getEl("custom-marker-feedback").textContent = error.message;
    }
  }

window.uiKitsRefresh = renderOwnedKits;
window.uiKitsInit = initAddKit;
window.renderBrandCatalog = renderBrandCatalog;
window.resetKitSize = function () { selectedKitSize = 0; };
window.uiOpenMarkerForm = openMarkerForm;

// Module-level init (jsdom injects scripts after DOM parse)
renderOwnedKits();
initAddKit();
populateMarkerBrands();
markerBrandSelect.addEventListener("change", updateCustomBrandVisibility);
formAddMarker.addEventListener("submit", submitMarkerForm);
core.getEl("btn-open-add-marker").addEventListener("click", function () { openMarkerForm(null); });
core.getEl("custom-marker-color").addEventListener("input", function (event) {
  core.getEl("custom-marker-hex").value = event.target.value.toUpperCase();
});
core.getEl("custom-marker-hex").addEventListener("input", function (event) {
  if (/^#[0-9a-f]{6}$/i.test(event.target.value)) {
    core.getEl("custom-marker-color").value = event.target.value;
  }
});
})();
