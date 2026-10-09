/**
 * platzeo Modal - Open / close / focus-trap logic.
 *
 * Opens the shared modal overlay when a `.platzeo-booking-btn` or a
 * `[data-action="open-modal"]` element is clicked, injects an iframe
 * with the correct embed URL, and handles closing + focus management.
 * A `[data-action="open-form"]` link opens it too when the page has no
 * booking form to jump to.
 *
 * @package platzeo_Reservations
 * @since   1.0.0
 */
(function () {
  "use strict";

  var modal = document.getElementById("platzeo-modal");
  var backdrop = modal ? modal.querySelector(".platzeo-modal__backdrop") : null;
  var closeBtn = modal ? modal.querySelector(".platzeo-modal__close") : null;
  var iframeWrap = modal
    ? modal.querySelector(".platzeo-modal__iframe-container")
    : null;
  var previousFocus = null;

  // Platform base URL (localized from PHP; filterable via `platzeo_api_base`).
  var apiBase = (
    (window.platzeoConfig && window.platzeoConfig.apiBase) ||
    "https://platzeo.de"
  ).replace(/\/$/, "");

  if (!modal || !closeBtn || !iframeWrap) {
    return;
  }

  /* ----------------------------------------------------------------
   * Open
   * -------------------------------------------------------------- */

  // The `id` echoed back in every postMessage from the embed. Matches the
  // `data-platzeo-id` of the iframe container so platzeo-embed.js can
  // resize the right iframe.
  var MODAL_ID = iframeWrap.getAttribute("data-platzeo-id") || "platzeo-modal";

  /**
   * Open the modal and inject an iframe for the given restaurant.
   *
   * Query params follow the platform embed contract:
   *   id, theme=light|dark|auto, lang=de|en, primary=<hex>, compact=1.
   *
   * @param {Object} opts
   * @param {string} opts.slug
   * @param {string} [opts.theme]
   * @param {string} [opts.lang]
   * @param {string} [opts.primary]
   * @param {boolean} [opts.compact]
   */
  function openModal(opts) {
    if (!opts || !opts.slug) {
      return;
    }

    // Remember where focus was so we can restore it on close.
    previousFocus = document.activeElement;

    // Build the iframe URL.
    var params = new URLSearchParams();
    params.set("id", MODAL_ID);
    if (opts.theme) params.set("theme", opts.theme);
    if (opts.lang) params.set("lang", opts.lang);
    if (opts.primary) params.set("primary", opts.primary);
    if (opts.compact) params.set("compact", "1");

    var src =
      apiBase +
      "/" +
      encodeURIComponent(opts.slug) +
      "/embed?" +
      params.toString();

    // Create the iframe.
    var iframe = document.createElement("iframe");
    iframe.src = src;
    iframe.style.border = "none";
    iframe.style.width = "100%";
    iframe.style.minHeight = "480px";
    iframe.style.display = "block";
    iframe.setAttribute("scrolling", "no");
    iframe.setAttribute("allow", "payment");
    iframe.setAttribute(
      "title",
      opts.lang === "en" ? "Reservation" : "Reservierung",
    );

    // Remove a stale iframe (e.g. modal re-opened before close finished).
    var stale = iframeWrap.querySelector("iframe");
    if (stale) {
      iframeWrap.removeChild(stale);
    }
    iframeWrap.scrollTop = 0;
    iframeWrap.appendChild(iframe);

    // Show modal.
    modal.style.display = "flex";
    document.body.style.overflow = "hidden";

    // Move focus into the modal.
    closeBtn.focus();
  }

  /**
   * Extract data attributes from a trigger element and open the modal.
   *
   * @param {HTMLElement} trigger
   */
  function openFromTrigger(trigger) {
    var compactAttr = trigger.getAttribute("data-compact");
    openModal({
      slug: trigger.getAttribute("data-slug") || "",
      theme: trigger.getAttribute("data-theme") || "",
      lang: trigger.getAttribute("data-lang") || "",
      primary: trigger.getAttribute("data-primary") || "",
      // Default to compact (no hero) inside the overlay unless explicitly off.
      compact:
        compactAttr === null
          ? true
          : compactAttr !== "0" && compactAttr !== "false" && compactAttr !== "",
    });
  }

  /* ----------------------------------------------------------------
   * Close
   * -------------------------------------------------------------- */

  function closeModal() {
    // Remove the iframe so it stops loading / playing media.
    var iframe = iframeWrap.querySelector("iframe");
    if (iframe) {
      iframeWrap.removeChild(iframe);
    }

    modal.style.display = "none";
    document.body.style.overflow = "";

    // Restore focus.
    if (previousFocus && typeof previousFocus.focus === "function") {
      previousFocus.focus();
    }
    previousFocus = null;
  }

  /* ----------------------------------------------------------------
   * Event listeners
   * -------------------------------------------------------------- */

  // Delegate clicks for booking buttons and availability slots.
  document.addEventListener("click", function (e) {
    // Booking button.
    var btn = e.target.closest(".platzeo-booking-btn");
    if (btn) {
      e.preventDefault();
      openFromTrigger(btn);
      return;
    }

    // Availability slot with data-action="open-modal".
    var slot = e.target.closest('[data-action="open-modal"]');
    if (slot) {
      e.preventDefault();
      openFromTrigger(slot);
      return;
    }

    // A link to the booking form of this page (`link_to="form"`). On a page
    // without a form it opens the overlay; with one the browser jumps to it.
    var formLink = e.target.closest('[data-action="open-form"]');
    if (formLink && !document.getElementById("platzeo-booking")) {
      e.preventDefault();
      openFromTrigger(formLink);
    }
  });

  // Close button.
  closeBtn.addEventListener("click", function (e) {
    e.preventDefault();
    closeModal();
  });

  // Backdrop click.
  backdrop.addEventListener("click", function () {
    closeModal();
  });

  // ESC key.
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && modal.style.display !== "none") {
      closeModal();
    }
  });

  /* ----------------------------------------------------------------
   * Focus trap
   * -------------------------------------------------------------- */

  modal.addEventListener("keydown", function (e) {
    if (e.key !== "Tab") {
      return;
    }

    var iframe = iframeWrap.querySelector("iframe");

    // The two focusable elements inside the modal.
    var first = closeBtn;
    var last = iframe || closeBtn;

    if (e.shiftKey) {
      // Shift+Tab: if on first element, wrap to last.
      if (document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else {
      // Tab: if on last element, wrap to first.
      if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
})();
