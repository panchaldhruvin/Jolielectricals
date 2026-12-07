/* ==========================================================================
   Spare Parts Catalog — Firebase Firestore v10 Modular + Demo Mode
   ========================================================================== */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getFirestore,
  collection,
  query,
  orderBy,
  getDocs
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const DEMO_PARTS = [
  {
    id: "demo-1",
    name: "Ceiling Fan Run Capacitor 2.5 uF",
    category: "Fan Parts",
    brand: "Havells",
    compatibleWith: "Most standard 1200mm AC ceiling fans",
    description: "Run capacitor for ceiling fans.",
    price: 95,
    inStock: true,
    imageData: "",
    createdAt: 4
  },
  {
    id: "demo-2",
    name: "18W LED Driver",
    category: "Light & LED",
    brand: "Bajaj",
    compatibleWith: "18W LED panel lights",
    description: "Replacement LED driver.",
    price: 140,
    inStock: true,
    imageData: "",
    createdAt: 3
  }
];

const demoBannerEl = document.getElementById("demoBanner");
const searchInputEl = document.getElementById("partSearchInput");
const categoryFilterEl = document.getElementById("categoryFilter");
const sortSelectEl = document.getElementById("sortSelect");
const loadingEl = document.getElementById("partsLoading");
const gridEl = document.getElementById("partsGrid");
const noPartsEl = document.getElementById("noPartsMessage");
const resetFiltersBtn = document.getElementById("resetFiltersBtn");
const modalEl = document.getElementById("partModal");
const modalBackdropEl = document.getElementById("partModalBackdrop");
const modalCloseEl = document.getElementById("partModalClose");
const modalBodyEl = document.getElementById("partModalBody");
const floatingWhatsAppEl = document.getElementById("floatingWhatsApp");

let allParts = [];
let isDemoMode = false;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#96;");
}

function getWhatsAppNumber() {
  const cfg = typeof SHOP_CONFIG !== "undefined" ? SHOP_CONFIG : {};
  const raw = String(cfg.whatsappNumber || "918000143299").replace(/\D/g, "");
  return raw || "918000143299";
}

function getShopName() {
  const cfg = typeof SHOP_CONFIG !== "undefined" ? SHOP_CONFIG : {};
  return cfg.shopName || "Joli Electricals";
}

function buildWhatsAppUrl(part) {
  const number = getWhatsAppNumber();
  const shopName = getShopName();
  const priceText = formatRupees(part.price);
  const message = `Hello *${shopName}* (Jhalod), I would like to enquire about the spare part: ${part.name} (Price: Rs. ${priceText}).`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function formatRupees(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "0";
  return num.toLocaleString("en-IN");
}

function normalizeImageSrc(imageData) {
  const raw = String(imageData || "").trim();
  if (!raw) return "";
  if (raw.startsWith("data:image/")) return raw;
  return `data:image/jpeg;base64,${raw}`;
}

function getCreatedAtMillis(val) {
  if (!val) return 0;
  if (typeof val === "number") return val;
  if (typeof val.toMillis === "function") return val.toMillis();
  if (val.seconds) return val.seconds * 1000;
  const parsed = Date.parse(val);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function renderMediaBlock(part, isModal = false) {
  const src = normalizeImageSrc(part.imageData);
  const altText = `${part.name || "Spare part"}`;
  if (!src) {
    return `<div class="${isModal ? "part-modal-placeholder" : "part-card-placeholder"}" aria-hidden="true">No Image</div>`;
  }
  return `<img src="${escapeAttr(src)}" alt="${escapeAttr(altText)}" class="${isModal ? "part-modal-img" : "part-card-img"}" loading="lazy" />`;
}

function populateCategories(parts) {
  if (!categoryFilterEl) return;
  const currentVal = categoryFilterEl.value || "all";
  const categories = Array.from(
    new Set(
      parts
        .map((p) => String(p.category || "").trim())
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b));

  const options = ['<option value="all">All Categories</option>'].concat(
    categories.map((cat) => `<option value="${escapeAttr(cat)}">${escapeHtml(cat)}</option>`)
  );
  categoryFilterEl.innerHTML = options.join("");

  if (categories.includes(currentVal)) {
    categoryFilterEl.value = currentVal;
  } else {
    categoryFilterEl.value = "all";
  }
}

function getFilteredAndSortedParts() {
  const queryText = searchInputEl ? (searchInputEl.value || "").trim().toLowerCase() : "";
  const selectedCategory = categoryFilterEl ? categoryFilterEl.value || "all" : "all";
  const sortBy = sortSelectEl ? sortSelectEl.value || "newest" : "newest";

  const filtered = allParts.filter((part) => {
    const categoryMatch =
      selectedCategory === "all" ||
      String(part.category || "").trim() === selectedCategory;

    if (!categoryMatch) return false;
    if (!queryText) return true;

    const haystack = [
      part.name,
      part.category,
      part.brand,
      part.compatibleWith,
      part.description
    ]
      .map((v) => String(v || "").toLowerCase())
      .join(" ");

    return haystack.includes(queryText);
  });

  filtered.sort((a, b) => {
    if (sortBy === "price-asc") {
      return (Number(a.price) || 0) - (Number(b.price) || 0);
    }
    if (sortBy === "price-desc") {
      return (Number(b.price) || 0) - (Number(a.price) || 0);
    }
    return getCreatedAtMillis(b.createdAt) - getCreatedAtMillis(a.createdAt);
  });

  return filtered;
}

function renderParts() {
  if (loadingEl) {
    loadingEl.hidden = true;
    loadingEl.style.display = "none";
  }

  const items = getFilteredAndSortedParts();
  if (!gridEl || !noPartsEl) return;

  if (!items.length) {
    gridEl.hidden = true;
    gridEl.innerHTML = "";
    noPartsEl.hidden = false;
    return;
  }

  noPartsEl.hidden = true;
  gridEl.hidden = false;

  gridEl.innerHTML = items
    .map((part) => {
      const inStock = Boolean(part.inStock);
      const stockClass = inStock ? "badge-in-stock" : "badge-out-of-stock";
      const stockLabel = inStock ? "In Stock" : "Out of Stock";
      const waUrl = buildWhatsAppUrl(part);

      return `
        <article class="part-card" data-part-id="${escapeAttr(part.id)}">
          <div class="part-card-media" data-open-modal="${escapeAttr(part.id)}" role="button" tabindex="0" aria-label="View details for ${escapeAttr(part.name)}">
            ${renderMediaBlock(part, false)}
            <span class="stock-badge ${stockClass}">${escapeHtml(stockLabel)}</span>
          </div>
          <div class="part-card-body">
            <div class="part-card-meta">
              <span class="part-category">${escapeHtml(part.category || "General")}</span>
              ${part.brand ? `<span class="part-brand">${escapeHtml(part.brand)}</span>` : ""}
            </div>
            <h3 class="part-card-title" data-open-modal="${escapeAttr(part.id)}">${escapeHtml(part.name)}</h3>
            <p class="part-card-price">Rs. ${escapeHtml(formatRupees(part.price))}</p>
            <div class="part-card-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-open-modal="${escapeAttr(part.id)}">Details</button>
              <a
                href="${escapeAttr(waUrl)}"
                class="btn btn-primary btn-sm part-wa-btn"
                target="_blank"
                rel="noopener noreferrer"
              >
                Enquire on WhatsApp
              </a>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function openModal(partId) {
  const part = allParts.find((p) => String(p.id) === String(partId));
  if (!part || !modalEl || !modalBodyEl) return;

  const inStock = Boolean(part.inStock);
  const stockClass = inStock ? "badge-in-stock" : "badge-out-of-stock";
  const stockLabel = inStock ? "In Stock" : "Out of Stock";
  const waUrl = buildWhatsAppUrl(part);

  modalBodyEl.innerHTML = `
    <div class="part-modal-grid">
      <div class="part-modal-media">
        ${renderMediaBlock(part, true)}
      </div>
      <div class="part-modal-details">
        <div class="part-modal-top">
          <span class="part-category">${escapeHtml(part.category || "General")}</span>
          <span class="stock-badge ${stockClass}">${escapeHtml(stockLabel)}</span>
        </div>
        <h2 id="modalPartTitle" class="part-modal-title">${escapeHtml(part.name)}</h2>
        <p class="part-modal-price">Rs. ${escapeHtml(formatRupees(part.price))}</p>
        ${part.brand ? `<p class="part-modal-row"><strong>Brand:</strong> ${escapeHtml(part.brand)}</p>` : ""}
        ${part.compatibleWith ? `<p class="part-modal-row"><strong>Compatible With:</strong> ${escapeHtml(part.compatibleWith)}</p>` : ""}
        ${part.description ? `<p class="part-modal-desc">${escapeHtml(part.description)}</p>` : ""}
        <div class="part-modal-actions">
          <a
            href="${escapeAttr(waUrl)}"
            class="btn btn-primary"
            target="_blank"
            rel="noopener noreferrer"
          >
            Enquire on WhatsApp
          </a>
        </div>
      </div>
    </div>
  `;

  modalEl.hidden = false;
  document.body.classList.add("modal-open");
  if (modalCloseEl) modalCloseEl.focus();
}

function closeModal() {
  if (!modalEl || !modalBodyEl) return;
  modalEl.hidden = true;
  modalBodyEl.innerHTML = "";
  document.body.classList.remove("modal-open");
}

async function loadParts() {
  const fbCfg = typeof FIREBASE_CONFIG !== "undefined" ? FIREBASE_CONFIG : {};
  const hasApiKey = Boolean(fbCfg && String(fbCfg.apiKey || "").trim());

  if (!hasApiKey) {
    isDemoMode = true;
    if (demoBannerEl) demoBannerEl.hidden = false;
    allParts = DEMO_PARTS.slice();
    populateCategories(allParts);
    renderParts();
    return;
  }

  isDemoMode = false;
  if (demoBannerEl) demoBannerEl.hidden = true;

  try {
    const app = initializeApp(fbCfg);
    const db = getFirestore(app);
    const partsQuery = query(collection(db, "parts"), orderBy("createdAt", "desc"));
    const snapshot = await getDocs(partsQuery);

    allParts = snapshot.docs.map((docSnap) => {
      const data = docSnap.data() || {};
      return {
        id: docSnap.id,
        name: data.name || "Unnamed Part",
        category: data.category || "General",
        brand: data.brand || "",
        compatibleWith: data.compatibleWith || "",
        description: data.description || "",
        price: Number(data.price) || 0,
        inStock: Boolean(data.inStock),
        imageData: data.imageData || "",
        createdAt: data.createdAt || 0
      };
    });

    populateCategories(allParts);
    renderParts();
  } catch (err) {
    console.error("Error loading spare parts:", err);
    if (loadingEl) {
      loadingEl.hidden = true;
      loadingEl.style.display = "none";
    }
    if (gridEl) gridEl.hidden = true;
    if (noPartsEl) {
      noPartsEl.hidden = false;
      noPartsEl.innerHTML = `
        <h3>Unable to load spare parts</h3>
        <p>Please check your connection or try again shortly.</p>
      `;
    }
  }
}

function bindEvents() {
  if (searchInputEl) searchInputEl.addEventListener("input", renderParts);
  if (categoryFilterEl) categoryFilterEl.addEventListener("change", renderParts);
  if (sortSelectEl) sortSelectEl.addEventListener("change", renderParts);

  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener("click", () => {
      if (searchInputEl) searchInputEl.value = "";
      if (categoryFilterEl) categoryFilterEl.value = "all";
      if (sortSelectEl) sortSelectEl.value = "newest";
      renderParts();
    });
  }

  if (gridEl) {
    gridEl.addEventListener("click", (event) => {
      const waLink = event.target.closest(".part-wa-btn");
      if (waLink) return;

      const trigger = event.target.closest("[data-open-modal]");
      if (trigger) {
        openModal(trigger.getAttribute("data-open-modal"));
      }
    });

    gridEl.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        const trigger = event.target.closest("[data-open-modal]");
        if (trigger) {
          event.preventDefault();
          openModal(trigger.getAttribute("data-open-modal"));
        }
      }
    });
  }

  if (modalCloseEl) modalCloseEl.addEventListener("click", closeModal);
  if (modalBackdropEl) modalBackdropEl.addEventListener("click", closeModal);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modalEl && !modalEl.hidden) {
      closeModal();
    }
  });

  if (floatingWhatsAppEl) {
    floatingWhatsAppEl.href = `https://wa.me/${getWhatsAppNumber()}`;
  }
}

bindEvents();
loadParts();
