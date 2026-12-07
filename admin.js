/* ==========================================================================
   Spare Parts Admin — Firebase Auth + Firestore v10 Modular + Photo Compression
   ========================================================================== */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  orderBy,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const MAX_IMAGE_WIDTH = 800;
const MAX_BASE64_CHARS = 380000; // ~285 KB decoded binary limit (under 300 KB)

const DEMO_ADMIN_PARTS = [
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
    createdAtMs: 4
  },
  {
    id: "demo-2",
    name: "18W LED Driver",
    category: "Light & LED",
    brand: "Generic",
    compatibleWith: "18W LED panel lights",
    description: "Replacement LED driver.",
    price: 140,
    inStock: true,
    imageData: "",
    createdAtMs: 3
  }
];

const demoBannerEl = document.getElementById("adminDemoBanner");
const feedbackEl = document.getElementById("adminFeedback");
const errorAlertEl = document.getElementById("adminErrorAlert");
const loginSectionEl = document.getElementById("loginSection");
const loginFormEl = document.getElementById("adminLoginForm");
const adminEmailEl = document.getElementById("adminEmail");
const adminPasswordEl = document.getElementById("adminPassword");
const loginSubmitBtnEl = document.getElementById("loginSubmitBtn");

const dashboardEl = document.getElementById("adminDashboard");
const adminUserLabelEl = document.getElementById("adminUserLabel");
const logoutBtnEl = document.getElementById("logoutBtn");

const partFormEl = document.getElementById("partForm");
const partFormTitleEl = document.getElementById("partFormTitle");
const editingPartIdEl = document.getElementById("editingPartId");
const existingImageDataEl = document.getElementById("existingImageData");
const partNameEl = document.getElementById("partName");
const partCategoryEl = document.getElementById("partCategory");
const partBrandEl = document.getElementById("partBrand");
const partPriceEl = document.getElementById("partPrice");
const partCompatibleEl = document.getElementById("partCompatible");
const partDescriptionEl = document.getElementById("partDescription");
const partPhotoEl = document.getElementById("partPhoto");
const photoInfoEl = document.getElementById("photoInfo");
const photoPreviewWrapEl = document.getElementById("photoPreviewWrap");
const photoPreviewEl = document.getElementById("photoPreview");
const removePhotoBtnEl = document.getElementById("removePhotoBtn");
const partInStockEl = document.getElementById("partInStock");
const savePartBtnEl = document.getElementById("savePartBtn");
const cancelEditBtnEl = document.getElementById("cancelEditBtn");

const adminPartsCountEl = document.getElementById("adminPartsCount");
const adminPartsListEl = document.getElementById("adminPartsList");

let authInstance = null;
let dbInstance = null;
let isDemoMode = false;
let currentUser = null;
let adminParts = [];
let compressedNewImageData = "";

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

function showSuccess(msg) {
  if (errorAlertEl) {
    errorAlertEl.hidden = true;
    errorAlertEl.textContent = "";
  }
  if (feedbackEl) {
    feedbackEl.textContent = msg;
    feedbackEl.hidden = false;
  }
}

function showError(msg) {
  if (feedbackEl) {
    feedbackEl.hidden = true;
    feedbackEl.textContent = "";
  }
  if (errorAlertEl) {
    errorAlertEl.textContent = msg;
    errorAlertEl.hidden = false;
  }
}

function clearAlerts() {
  if (feedbackEl) {
    feedbackEl.hidden = true;
    feedbackEl.textContent = "";
  }
  if (errorAlertEl) {
    errorAlertEl.hidden = true;
    errorAlertEl.textContent = "";
  }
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

function setPhotoPreview(dataUrl, labelText = "") {
  if (!photoPreviewWrapEl || !photoPreviewEl) return;
  if (dataUrl) {
    photoPreviewEl.src = dataUrl;
    photoPreviewWrapEl.hidden = false;
  } else {
    photoPreviewEl.src = "";
    photoPreviewWrapEl.hidden = true;
  }
  if (photoInfoEl) {
    photoInfoEl.textContent = labelText;
  }
}

function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Please choose a valid image file."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not load image."));
      img.onload = () => {
        let targetW = img.width;
        let targetH = img.height;

        if (targetW > MAX_IMAGE_WIDTH) {
          targetH = Math.round((targetH * MAX_IMAGE_WIDTH) / targetW);
          targetW = MAX_IMAGE_WIDTH;
        }

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Image compression not supported on this browser."));
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        let quality = 0.82;
        let dataUrl = canvas.toDataURL("image/jpeg", quality);

        while (dataUrl.length > MAX_BASE64_CHARS && quality > 0.35) {
          quality = Math.max(0.35, Number((quality - 0.1).toFixed(2)));
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }

        if (dataUrl.length > MAX_BASE64_CHARS) {
          reject(
            new Error("Photo is still over ~300 KB after compression. Please pick a smaller or simpler photo.")
          );
          return;
        }

        const approxKb = Math.round((dataUrl.length * 3) / 4 / 1024);
        resolve({ dataUrl, width: targetW, height: targetH, approxKb });
      };
      img.src = String(event.target.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function resetPartForm() {
  if (!partFormEl) return;
  partFormEl.reset();
  if (editingPartIdEl) editingPartIdEl.value = "";
  if (existingImageDataEl) existingImageDataEl.value = "";
  compressedNewImageData = "";
  if (partInStockEl) partInStockEl.checked = true;
  if (partFormTitleEl) partFormTitleEl.textContent = "Add New Spare Part";
  if (savePartBtnEl) savePartBtnEl.textContent = "Save Part";
  if (cancelEditBtnEl) cancelEditBtnEl.hidden = true;
  setPhotoPreview("", "");
}

function startEditPart(partId) {
  const part = adminParts.find((p) => String(p.id) === String(partId));
  if (!part) return;

  clearAlerts();
  if (editingPartIdEl) editingPartIdEl.value = part.id;
  if (partNameEl) partNameEl.value = part.name || "";
  if (partCategoryEl) partCategoryEl.value = part.category || "";
  if (partBrandEl) partBrandEl.value = part.brand || "";
  if (partPriceEl) partPriceEl.value = Number(part.price) || 0;
  if (partCompatibleEl) partCompatibleEl.value = part.compatibleWith || "";
  if (partDescriptionEl) partDescriptionEl.value = part.description || "";
  if (partInStockEl) partInStockEl.checked = Boolean(part.inStock);

  const normalizedImg = normalizeImageSrc(part.imageData);
  if (existingImageDataEl) existingImageDataEl.value = normalizedImg;
  compressedNewImageData = "";
  if (partPhotoEl) partPhotoEl.value = "";

  if (partFormTitleEl) partFormTitleEl.textContent = "Edit Spare Part";
  if (savePartBtnEl) savePartBtnEl.textContent = "Update Part";
  if (cancelEditBtnEl) cancelEditBtnEl.hidden = false;

  if (normalizedImg) {
    setPhotoPreview(normalizedImg, "Current saved photo (upload a new one to replace)");
  } else {
    setPhotoPreview("", "");
  }

  partFormEl.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderAdminPartsList() {
  if (!adminPartsListEl || !adminPartsCountEl) return;
  adminPartsCountEl.textContent = String(adminParts.length);

  if (!adminParts.length) {
    adminPartsListEl.innerHTML = `<p style="color: var(--text-muted); margin: 0;">No parts added yet.</p>`;
    return;
  }

  adminPartsListEl.innerHTML = adminParts
    .map((part) => {
      const inStock = Boolean(part.inStock);
      const imgSrc = normalizeImageSrc(part.imageData);
      const thumbHtml = imgSrc
        ? `<img src="${escapeAttr(imgSrc)}" alt="${escapeAttr(part.name)}" style="width: 64px; height: 64px; object-fit: cover; border-radius: 8px; flex-shrink: 0; border: 1px solid var(--border-light);" />`
        : `<div style="width: 64px; height: 64px; border-radius: 8px; background: var(--placeholder-bg); border: 1px dashed var(--placeholder-border); display: grid; place-items: center; font-size: 0.72rem; font-weight: 700; color: var(--blue-dark); flex-shrink: 0; text-align: center;">No Photo</div>`;

      return `
        <div
          data-admin-part-id="${escapeAttr(part.id)}"
          style="
            border: 1px solid var(--border-light);
            border-radius: 10px;
            padding: 0.85rem;
            background: var(--bg-page);
            display: flex;
            flex-direction: column;
            gap: 0.65rem;
          "
        >
          <div style="display: flex; gap: 0.75rem; align-items: center;">
            ${thumbHtml}
            <div style="min-width: 0; flex: 1;">
              <div style="font-weight: 800; color: var(--blue-primary); font-size: 1rem;">
                ${escapeHtml(part.name)}
              </div>
              <div style="font-size: 0.85rem; color: var(--text-muted);">
                ${escapeHtml(part.category || "General")}${part.brand ? ` &bull; ${escapeHtml(part.brand)}` : ""}
              </div>
              <div style="font-weight: 800; color: var(--blue-dark); font-size: 0.95rem;">
                Rs. ${escapeHtml(formatRupees(part.price))} &bull;
                <span style="color: ${inStock ? "var(--success-green)" : "var(--error-red)"};">
                  ${inStock ? "In Stock" : "Out of Stock"}
                </span>
              </div>
            </div>
          </div>

          <div style="display: flex; gap: 0.45rem; flex-wrap: wrap;">
            <button type="button" class="btn btn-outline-blue btn-sm" data-action="edit" data-id="${escapeAttr(part.id)}">
              Edit
            </button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="toggle-stock" data-id="${escapeAttr(part.id)}">
              ${inStock ? "Mark Out of Stock" : "Mark In Stock"}
            </button>
            <button
              type="button"
              class="btn btn-sm"
              data-action="delete"
              data-id="${escapeAttr(part.id)}"
              style="background: #fdecea; color: var(--error-red); border-color: #f2b4ae;"
            >
              Delete
            </button>
          </div>
        </div>
      `;
    })
    .join("");
}

async function fetchAdminParts() {
  if (isDemoMode || !dbInstance) {
    adminParts = DEMO_ADMIN_PARTS.slice().sort(
      (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
    );
    renderAdminPartsList();
    return;
  }

  const q = query(collection(dbInstance, "parts"), orderBy("createdAt", "desc"));
  const snap = await getDocs(q);
  adminParts = snap.docs.map((docSnap) => {
    const d = docSnap.data() || {};
    return {
      id: docSnap.id,
      name: d.name || "",
      category: d.category || "",
      brand: d.brand || "",
      compatibleWith: d.compatibleWith || "",
      description: d.description || "",
      price: Number(d.price) || 0,
      inStock: Boolean(d.inStock),
      imageData: d.imageData || "",
      createdAtMs: getCreatedAtMillis(d.createdAt)
    };
  });
  renderAdminPartsList();
}

async function handlePartSubmit(event) {
  event.preventDefault();
  clearAlerts();

  const name = partNameEl ? partNameEl.value.trim() : "";
  const category = partCategoryEl ? partCategoryEl.value.trim() : "";
  const brand = partBrandEl ? partBrandEl.value.trim() : "";
  const priceRaw = partPriceEl ? partPriceEl.value.trim() : "";
  const price = Number(priceRaw);
  const compatibleWith = partCompatibleEl ? partCompatibleEl.value.trim() : "";
  const description = partDescriptionEl ? partDescriptionEl.value.trim() : "";
  const inStock = partInStockEl ? Boolean(partInStockEl.checked) : true;
  const editingId = editingPartIdEl ? editingPartIdEl.value.trim() : "";

  if (!name) {
    showError("Please enter the part name.");
    partNameEl?.focus();
    return;
  }
  if (!category) {
    showError("Please enter or select a category.");
    partCategoryEl?.focus();
    return;
  }
  if (!priceRaw || !Number.isFinite(price) || price < 0) {
    showError("Please enter a valid price in Rs.");
    partPriceEl?.focus();
    return;
  }

  const finalImageData = compressedNewImageData
    ? compressedNewImageData
    : existingImageDataEl
      ? existingImageDataEl.value.trim()
      : "";

  const payload = {
    name,
    category,
    brand,
    compatibleWith,
    description,
    price,
    inStock,
    imageData: finalImageData
  };

  if (isDemoMode) {
    if (editingId) {
      adminParts = adminParts.map((item) =>
        item.id === editingId ? { ...item, ...payload } : item
      );
      showSuccess("Demo mode: part updated locally (connect Firebase to save permanently).");
    } else {
      adminParts.unshift({
        id: `demo-${Date.now()}`,
        ...payload,
        createdAtMs: Date.now()
      });
      showSuccess("Demo mode: part added locally (connect Firebase to save permanently).");
    }
    renderAdminPartsList();
    resetPartForm();
    return;
  }

  if (!dbInstance) {
    showError("Firestore is not initialized.");
    return;
  }

  if (savePartBtnEl) savePartBtnEl.disabled = true;

  try {
    if (editingId) {
      await updateDoc(doc(dbInstance, "parts", editingId), payload);
      showSuccess("Part updated successfully.");
    } else {
      await addDoc(collection(dbInstance, "parts"), {
        ...payload,
        createdAt: serverTimestamp()
      });
      showSuccess("New part added successfully.");
    }
    resetPartForm();
    await fetchAdminParts();
  } catch (err) {
    console.error("Save part failed:", err);
    showError(err.message || "Could not save part. Check your admin login and Firestore rules.");
  } finally {
    if (savePartBtnEl) savePartBtnEl.disabled = false;
  }
}

async function handleToggleStock(partId) {
  clearAlerts();
  const part = adminParts.find((p) => String(p.id) === String(partId));
  if (!part) return;

  const nextStock = !Boolean(part.inStock);

  if (isDemoMode) {
    part.inStock = nextStock;
    renderAdminPartsList();
    showSuccess(`Demo mode: marked "${part.name}" as ${nextStock ? "In Stock" : "Out of Stock"}.`);
    return;
  }

  try {
    await updateDoc(doc(dbInstance, "parts", partId), { inStock: nextStock });
    showSuccess(`Updated stock status for "${part.name}".`);
    await fetchAdminParts();
  } catch (err) {
    console.error("Stock toggle failed:", err);
    showError(err.message || "Could not update stock status.");
  }
}

async function handleDeletePart(partId) {
  clearAlerts();
  const part = adminParts.find((p) => String(p.id) === String(partId));
  if (!part) return;

  const confirmed = window.confirm(`Delete "${part.name}"? This cannot be undone.`);
  if (!confirmed) return;

  if (isDemoMode) {
    adminParts = adminParts.filter((p) => String(p.id) !== String(partId));
    if (editingPartIdEl && editingPartIdEl.value === partId) {
      resetPartForm();
    }
    renderAdminPartsList();
    showSuccess("Demo mode: part removed from list.");
    return;
  }

  try {
    await deleteDoc(doc(dbInstance, "parts", partId));
    if (editingPartIdEl && editingPartIdEl.value === partId) {
      resetPartForm();
    }
    showSuccess("Part deleted.");
    await fetchAdminParts();
  } catch (err) {
    console.error("Delete failed:", err);
    showError(err.message || "Could not delete part.");
  }
}

function bindUIEvents() {
  if (partPhotoEl) {
    partPhotoEl.addEventListener("change", async () => {
      clearAlerts();
      const file = partPhotoEl.files && partPhotoEl.files[0];
      if (!file) {
        compressedNewImageData = "";
        setPhotoPreview(existingImageDataEl?.value || "", "");
        return;
      }
      try {
        if (photoInfoEl) photoInfoEl.textContent = "Compressing photo...";
        const result = await compressImageFile(file);
        compressedNewImageData = result.dataUrl;
        setPhotoPreview(
          result.dataUrl,
          `Compressed: ${result.width}x${result.height}px (~${result.approxKb} KB)`
        );
      } catch (err) {
        compressedNewImageData = "";
        partPhotoEl.value = "";
        setPhotoPreview(existingImageDataEl?.value || "", "");
        showError(err.message || "Could not process photo.");
      }
    });
  }

  if (removePhotoBtnEl) {
    removePhotoBtnEl.addEventListener("click", () => {
      compressedNewImageData = "";
      if (existingImageDataEl) existingImageDataEl.value = "";
      if (partPhotoEl) partPhotoEl.value = "";
      setPhotoPreview("", "");
    });
  }

  if (partFormEl) {
    partFormEl.addEventListener("submit", handlePartSubmit);
  }

  if (cancelEditBtnEl) {
    cancelEditBtnEl.addEventListener("click", () => {
      clearAlerts();
      resetPartForm();
    });
  }

  if (adminPartsListEl) {
    adminPartsListEl.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-action]");
      if (!btn) return;
      const action = btn.getAttribute("data-action");
      const id = btn.getAttribute("data-id");
      if (!id) return;

      if (action === "edit") startEditPart(id);
      else if (action === "toggle-stock") handleToggleStock(id);
      else if (action === "delete") handleDeletePart(id);
    });
  }

  if (loginFormEl) {
    loginFormEl.addEventListener("submit", async (event) => {
      event.preventDefault();
      clearAlerts();

      const email = adminEmailEl ? adminEmailEl.value.trim() : "";
      const password = adminPasswordEl ? adminPasswordEl.value : "";

      if (!email || !password) {
        showError("Please enter both email and password.");
        return;
      }

      if (!authInstance) {
        showError("Firebase Auth is not configured yet.");
        return;
      }

      if (loginSubmitBtnEl) loginSubmitBtnEl.disabled = true;
      try {
        await signInWithEmailAndPassword(authInstance, email, password);
        if (adminPasswordEl) adminPasswordEl.value = "";
      } catch (err) {
        console.error("Login error:", err);
        showError("Login failed. Please check your email and password.");
      } finally {
        if (loginSubmitBtnEl) loginSubmitBtnEl.disabled = false;
      }
    });
  }

  if (logoutBtnEl) {
    logoutBtnEl.addEventListener("click", async () => {
      clearAlerts();
      if (isDemoMode) {
        showSuccess("Demo mode is active (no Firebase session to sign out from).");
        return;
      }
      if (authInstance) {
        try {
          await signOut(authInstance);
          resetPartForm();
        } catch (err) {
          showError(err.message || "Could not sign out.");
        }
      }
    });
  }
}

async function initAdmin() {
  bindUIEvents();

  const fbCfg = typeof FIREBASE_CONFIG !== "undefined" ? FIREBASE_CONFIG : {};
  const hasApiKey = Boolean(fbCfg && String(fbCfg.apiKey || "").trim());

  if (!hasApiKey) {
    isDemoMode = true;
    if (demoBannerEl) demoBannerEl.hidden = false;
    if (loginSectionEl) loginSectionEl.hidden = true;
    if (dashboardEl) dashboardEl.hidden = false;
    if (adminUserLabelEl) adminUserLabelEl.textContent = "Demo Mode (Local Preview)";
    await fetchAdminParts();
    return;
  }

  isDemoMode = false;
  if (demoBannerEl) demoBannerEl.hidden = true;

  const app = initializeApp(fbCfg);
  authInstance = getAuth(app);
  dbInstance = getFirestore(app);

  onAuthStateChanged(authInstance, async (user) => {
    currentUser = user || null;
    if (currentUser) {
      if (loginSectionEl) loginSectionEl.hidden = true;
      if (dashboardEl) dashboardEl.hidden = false;
      if (adminUserLabelEl) adminUserLabelEl.textContent = currentUser.email || "Admin";
      try {
        await fetchAdminParts();
      } catch (err) {
        console.error("Failed to fetch parts after login:", err);
        showError("Signed in, but could not load parts. Check Firestore rules.");
      }
    } else {
      adminParts = [];
      renderAdminPartsList();
      if (dashboardEl) dashboardEl.hidden = true;
      if (loginSectionEl) loginSectionEl.hidden = false;
    }
  });
}

initAdmin();