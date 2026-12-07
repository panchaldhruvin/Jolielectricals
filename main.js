/* ==========================================================================
   Shared UI Interactions — Mobile Navbar & FAQ Accordion
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  initMobileNav();
  initFaqAccordion();
  setDynamicMapSource();
});

/**
 * Toggles the responsive mobile navigation menu.
 */
function initMobileNav() {
  const toggleBtn = document.getElementById("navToggle");
  const navMenu = document.getElementById("navMenu");

  if (!toggleBtn || !navMenu) return;

  toggleBtn.addEventListener("click", () => {
    const isExpanded = toggleBtn.getAttribute("aria-expanded") === "true";
    toggleBtn.setAttribute("aria-expanded", String(!isExpanded));
    navMenu.classList.toggle("is-open", !isExpanded);
  });

  navMenu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      toggleBtn.setAttribute("aria-expanded", "false");
      navMenu.classList.remove("is-open");
    });
  });

  document.addEventListener("click", (event) => {
    if (
      navMenu.classList.contains("is-open") &&
      !navMenu.contains(event.target) &&
      !toggleBtn.contains(event.target)
    ) {
      toggleBtn.setAttribute("aria-expanded", "false");
      navMenu.classList.remove("is-open");
    }
  });
}

/**
 * Handles accessible expand/collapse for FAQ items.
 */
function initFaqAccordion() {
  const faqItems = document.querySelectorAll(".faq-item");
  if (!faqItems.length) return;

  faqItems.forEach((item) => {
    const button = item.querySelector(".faq-question");
    const answer = item.querySelector(".faq-answer");
    if (!button || !answer) return;

    button.addEventListener("click", () => {
      const isOpen = item.classList.contains("is-open");

      faqItems.forEach((other) => {
        if (other !== item) {
          other.classList.remove("is-open");
          const otherBtn = other.querySelector(".faq-question");
          if (otherBtn) otherBtn.setAttribute("aria-expanded", "false");
        }
      });

      item.classList.toggle("is-open", !isOpen);
      button.setAttribute("aria-expanded", String(!isOpen));
    });
  });
}

/**
 * Sets Google Map iframe and directions link from SHOP_CONFIG if available.
 */
function setDynamicMapSource() {
  if (typeof SHOP_CONFIG === "undefined") return;

  const mapIframe = document.getElementById("googleMapFrame");
  if (mapIframe && SHOP_CONFIG.googleMapEmbedUrl) {
    mapIframe.setAttribute("src", SHOP_CONFIG.googleMapEmbedUrl);
  }

  const dirLink = document.getElementById("googleMapDirections");
  if (dirLink && SHOP_CONFIG.googleMapDirectionsUrl) {
    dirLink.setAttribute("href", SHOP_CONFIG.googleMapDirectionsUrl);
  }
}