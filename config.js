/* ==========================================================================
   Centralized Shop Configuration — Joli Electricals, Jhalod
   ========================================================================== */

const SHOP_CONFIG = {
  shopName: "Joli Electricals",
  phoneDisplay: "8000143299",
  phoneHref: "tel:+918000143299",
  whatsappNumber: "918000143299",
  address: "Near Urban Bank, Near Vegetable Market, Jhalod, Dahod, Gujarat 389170",
  hours: "Mon-Sat 9:00 AM - 8:00 PM",
  serviceArea: "Jhalod and nearby areas only",
  googleMapUrl: "https://share.google/fO05CgEGlewaw8buK"
};

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyC_OjCjqegXlaIsV1zPwK_8ED5nbJnLz8o",
  authDomain: "joli-electricals.firebaseapp.com",
  projectId: "joli-electricals",
  storageBucket: "joli-electricals.firebasestorage.app",
  messagingSenderId: "337866211231",
  appId: "1:337866211231:web:bd160774b38c4caef5c7aa"
};

/**
 * Populates elements with [data-config] attributes using SHOP_CONFIG.
 */
function applyShopConfig() {
  const nodes = document.querySelectorAll("[data-config]");
  nodes.forEach((el) => {
    const key = el.getAttribute("data-config");
    const attr = el.getAttribute("data-config-attr");

    if (!Object.prototype.hasOwnProperty.call(SHOP_CONFIG, key)) {
      return;
    }

    const value = SHOP_CONFIG[key];

    if (attr === "href") {
      if (key === "whatsappNumber") {
        const cleanNum = String(value).replace(/\D/g, "");
        el.setAttribute("href", `https://wa.me/${cleanNum}`);
      } else {
        el.setAttribute("href", value);
      }
    } else if (attr === "src") {
      el.setAttribute("src", value);
    } else {
      el.textContent = value;
    }
  });

  if (document.title.includes("[SHOP NAME]")) {
    document.title = document.title.replace("[SHOP NAME]", SHOP_CONFIG.shopName);
  }
}

document.addEventListener("DOMContentLoaded", applyShopConfig);
