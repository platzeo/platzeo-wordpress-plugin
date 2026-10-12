/**
 * platzeo Embed - PostMessage resize handler.
 *
 * Listens for messages from the platzeo booking iframe (`/<slug>/embed`)
 * and adjusts the iframe height accordingly.  Also re-dispatches booking
 * events as native CustomEvents on `document` so themes / other plugins
 * can react to them.
 *
 * Embed contract (iframe -> parent, always `{ type, id }`):
 *   platzeo:ready             { lang, title }
 *   platzeo:resize            { height }
 *   platzeo:booking-confirmed { status }   confirmed | pending | unverified
 *   platzeo:step-changed      { step }
 *
 * and one message to the iframe, the answer to `platzeo:ready` of a seamless
 * frame whose address names no light or dark theme:
 *   platzeo:backdrop          { backdrop } light | dark | unknown
 *
 * `id` is the value the plugin passed as `?id=` when building the iframe
 * URL; it equals the `data-platzeo-id` of the wrapper element (inline
 * widget) or of the modal iframe container.
 *
 * A message is accepted only from a frame this plugin put on the page, and
 * only from the platform: the production hosts, or the host configured as
 * `platzeo_api_base` and its restaurant subdomains.
 *
 * @package platzeo_Reservations
 * @since   1.0.0
 */
(function () {
  "use strict";

  // Exact origins that may post messages to this page.
  var ALLOWED_ORIGINS = [
    "https://platzeo.de",
    "https://www.platzeo.de",
    "https://platzeo.rbm.systems",
  ];

  // Restaurant subdomains: https://<slug>.platzeo.de / https://<slug>.platzeo.rbm.systems
  var SUBDOMAIN_ORIGIN = /^https:\/\/[a-z0-9-]+\.platzeo\.(de|rbm\.systems)$/;

  // The configured platform (option / filter `platzeo_api_base`). The site
  // administrator chose it, so it is trusted with its own scheme (a local or
  // staging platform runs on http or on another host), together with its
  // restaurant subdomains (`<slug>.<host>`).
  var cfg = window.platzeoConfig || {};
  var cfgUrl = null;
  if (cfg.apiBase) {
    try {
      cfgUrl = new URL(cfg.apiBase);
      if (cfgUrl.protocol !== "https:" && cfgUrl.protocol !== "http:") {
        cfgUrl = null;
      } else if (ALLOWED_ORIGINS.indexOf(cfgUrl.origin) === -1) {
        ALLOWED_ORIGINS.push(cfgUrl.origin);
      }
    } catch (err) {
      cfgUrl = null;
    }
  }

  function isConfiguredSubdomain(origin) {
    if (!cfgUrl) return false;
    try {
      var o = new URL(origin);
      if (o.protocol !== cfgUrl.protocol || o.port !== cfgUrl.port) return false;
      var suffix = "." + cfgUrl.hostname.replace(/^www\./, "");
      var label = o.hostname.slice(0, o.hostname.length - suffix.length);
      return (
        o.hostname.length > suffix.length &&
        o.hostname.slice(-suffix.length) === suffix &&
        /^[a-z0-9-]+$/.test(label)
      );
    } catch (err) {
      return false;
    }
  }

  function isAllowedOrigin(origin) {
    return (
      ALLOWED_ORIGINS.indexOf(origin) !== -1 ||
      SUBDOMAIN_ORIGIN.test(origin) ||
      isConfiguredSubdomain(origin)
    );
  }

  /**
   * The iframe a message came from: matched by its window, so a frame cannot
   * resize another one by sending its id. The id is the fallback for browsers
   * that do not expose `source`.
   *
   * @param {MessageEvent} e
   * @returns {HTMLIFrameElement|null}
   */
  function frameOf(e) {
    var frames = document.querySelectorAll("[data-platzeo-id] iframe");
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === e.source) return frames[i];
    }
    if (!e.source && e.data && e.data.id) {
      var widget = document.querySelector(
        '[data-platzeo-id="' + cssEscape(String(e.data.id)) + '"]',
      );
      return widget ? widget.querySelector("iframe") : null;
    }
    return null;
  }

  window.addEventListener("message", function (e) {
    if (!e.data || typeof e.data !== "object") {
      return;
    }

    if (!isAllowedOrigin(e.origin)) {
      return;
    }

    var type = e.data.type;
    if (typeof type !== "string" || type.indexOf("platzeo:") !== 0) {
      return;
    }

    var iframe = frameOf(e);
    if (!iframe) {
      return;
    }

    if (type === "platzeo:resize") {
      handleResize(iframe, e.data);
    } else if (type === "platzeo:ready") {
      // The embed names itself in its language: use it for screen readers.
      if (typeof e.data.title === "string" && e.data.title.trim()) {
        iframe.setAttribute("title", e.data.title.trim().slice(0, 200));
      }
      tellBackdrop(iframe, e);
    } else if (
      type === "platzeo:booking-confirmed" ||
      type === "platzeo:step-changed"
    ) {
      // detail = { type, id, step?, status? } - `id` identifies the widget
      // instance. `status` says what became of the booking: confirmed, pending
      // (the restaurant still has to accept it) or unverified (the guest has
      // to confirm the e-mail address first).
      var detail = { type: type, id: widgetIdOf(iframe) };
      if (typeof e.data.step === "string") detail.step = e.data.step;
      if (
        type === "platzeo:booking-confirmed" &&
        STATUSES.indexOf(e.data.status) !== -1
      ) {
        detail.status = e.data.status;
      }
      document.dispatchEvent(new CustomEvent(type, { detail: detail }));
    }
  });

  var STATUSES = ["confirmed", "pending", "unverified"];

  /* ----------------------------------------------------------------
   * What is behind a seamless frame
   *
   * A seamless frame is see-through, so its text has to be readable on the
   * page behind it. The frame cannot see that page; it guesses (light) and
   * is told here. It then loads itself once more with the fitting theme, or
   * with its own background when nobody can tell. Same rules as the
   * platform's widget.js.
   * Verdicts: true dark, false light, null cannot tell, undefined nothing
   * painted here (look further up).
   * -------------------------------------------------------------- */

  var RGB =
    "rgba?\\(\\s*([\\d.]+)[,\\s]+([\\d.]+)[,\\s]+([\\d.]+)(?:[,\\s/]+([\\d.]+)(%)?)?\\s*\\)";
  var RGB_ONLY = new RegExp("^" + RGB + "$");
  // Colours the browser may write in another notation; those are not read.
  var OTHER_COLOUR =
    /(?:color|color-mix|lab|lch|oklab|oklch|hsla?|hwb|light-dark)\(|#[0-9a-f]{3,8}\b|currentcolor/i;

  /** A match of RGB: its opacity and whether white text reads better on it. */
  function shade(m) {
    var lum = 0;
    var weights = [0.2126, 0.7152, 0.0722];
    for (var i = 0; i < 3; i++) {
      var c = parseFloat(m[i + 1]) / 255;
      lum +=
        weights[i] *
        (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    }
    return {
      alpha: m[4] == null ? 1 : parseFloat(m[4]) / (m[5] ? 100 : 1),
      dark: lum < 0.18,
    };
  }

  function colourVerdict(value) {
    value = String(value || "");
    if (!value || value === "transparent") return undefined;
    var m = RGB_ONLY.exec(value);
    if (!m) return null;
    var c = shade(m);
    return c.alpha < 0.5 ? undefined : c.dark;
  }

  // Gradients only: dark when every colour stop is dark, light when every
  // one is light. A gradient from light to dark has no answer.
  function gradientVerdict(image) {
    var re = new RegExp(RGB, "g");
    var m;
    var solid = 0;
    var clear = 0;
    var dark = 0;
    while ((m = re.exec(image))) {
      var c = shade(m);
      if (c.alpha < 0.5) {
        clear++;
        continue;
      }
      solid++;
      if (c.dark) dark++;
    }
    if (OTHER_COLOUR.test(image.replace(re, ""))) return null;
    if (!solid) return clear ? undefined : null;
    if (clear) return null;
    return dark === solid ? true : dark === 0 ? false : null;
  }

  function paintVerdict(style) {
    var colour = colourVerdict(style.backgroundColor);
    var image = String(style.backgroundImage || "none");
    if (image === "none") return colour;
    if (
      /gradient\(/.test(image) &&
      !/(?:url|image-set|image|element|cross-fade)\(/.test(image)
    ) {
      var verdict = gradientVerdict(image);
      return verdict === undefined ? colour : verdict;
    }
    // A picture: nobody can know what it shows. A colour on the same element
    // (a texture over a colour) is taken as what is around the text.
    return colour === undefined ? null : colour;
  }

  // The page itself, where no element has a background: white, or the
  // browser's dark canvas on a page that declares color-scheme.
  function canvasIsDark() {
    var root = document.documentElement;
    var probe = document.createElement("div");
    probe.style.cssText =
      "position:absolute;width:0;height:0;visibility:hidden;background-color:Canvas";
    root.appendChild(probe);
    var verdict = colourVerdict(getComputedStyle(probe).backgroundColor);
    root.removeChild(probe);
    return verdict === true;
  }

  function backdropIsDark(el) {
    try {
      for (var node = el; node && node.nodeType === 1; node = node.parentNode) {
        var verdict = paintVerdict(getComputedStyle(node));
        if (verdict !== undefined) return verdict;
      }
      return canvasIsDark();
    } catch (err) {
      /* not a rendered element */
    }
    return null;
  }

  /** A flag in an embed address, read as the embed reads it. */
  function flagOf(url, name) {
    var v = String(url.searchParams.get(name) || "").toLowerCase();
    return v === "1" || v === "true" || v === "yes" || v === "on";
  }

  /**
   * Answer `platzeo:ready` of a seamless frame without a fixed theme. The
   * address in the `src` attribute stays as the plugin wrote it; after its
   * reload the frame has an explicit address and no longer listens.
   *
   * @param {HTMLIFrameElement} iframe
   * @param {MessageEvent} e
   */
  function tellBackdrop(iframe, e) {
    if (!e.source) return;
    var url;
    try {
      url = new URL(iframe.getAttribute("src") || "", window.location.href);
    } catch (err) {
      return;
    }
    var theme = String(url.searchParams.get("theme") || "").toLowerCase();
    if (!flagOf(url, "seamless") || theme === "light" || theme === "dark") {
      return;
    }
    var dark = backdropIsDark(iframe);
    try {
      e.source.postMessage(
        {
          type: "platzeo:backdrop",
          id: widgetIdOf(iframe),
          backdrop: dark === null ? "unknown" : dark ? "dark" : "light",
        },
        e.origin,
      );
    } catch (err) {
      /* the frame is gone */
    }
  }

  function widgetIdOf(iframe) {
    var widget = iframe.closest ? iframe.closest("[data-platzeo-id]") : null;
    return widget ? widget.getAttribute("data-platzeo-id") : "";
  }

  /**
   * Resize the iframe to the height its page reports.
   *
   * @param {HTMLIFrameElement} iframe
   * @param {Object} data PostMessage payload with `height`.
   */
  function handleResize(iframe, data) {
    var height = parseInt(data.height, 10);
    if (isNaN(height) || height <= 0 || height > 20000) {
      return;
    }

    // Add a small buffer to prevent scrollbar flicker.
    height = height + 2;

    iframe.style.height = height + "px";
    iframe.style.minHeight = height + "px";
    iframe.height = height;
    // From here on the frame is as tall as its content. Until the first
    // message it may scroll, so a page that never reports (blocked script,
    // old browser) can still be used.
    iframe.setAttribute("scrolling", "no");
    iframe.style.overflow = "hidden";

    // Inline widgets grow with their content. The modal container keeps its
    // own max-height and scrolls instead, so leave it alone.
    var widget = iframe.closest ? iframe.closest("[data-platzeo-id]") : iframe.parentNode;
    if (widget && widget.classList.contains("platzeo-booking-widget")) {
      widget.style.minHeight = height + "px";
    }
  }

  // A free time of [platzeo_availability] with an iframe form on this page
  // (link_to="form"): the browser jumps to the form, and the form loads
  // again with the chip's slot in its address (`date`, `time`, `partySize`).
  // It opens with that slot chosen when it is still free; a platform that
  // does not know the three parameters opens as before.
  document.addEventListener("click", function (e) {
    var chip = e.target && e.target.closest ? e.target.closest('[data-action="open-form"][data-date]') : null;
    if (!chip) return;
    var target = document.getElementById("platzeo-booking");
    if (!target || !target.classList.contains("platzeo-booking-widget")) return;
    if (target.getAttribute("data-slug") !== chip.getAttribute("data-slug")) return;
    var iframe = target.querySelector("iframe");
    var date = chip.getAttribute("data-date") || "";
    if (!iframe || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    var url;
    try {
      url = new URL(iframe.getAttribute("src") || "", window.location.href);
    } catch (err) {
      return;
    }
    var time = chip.getAttribute("data-time") || "";
    var party = chip.getAttribute("data-party") || "";
    url.searchParams.set("date", date);
    if (/^\d{2}:\d{2}$/.test(time)) url.searchParams.set("time", time);
    else url.searchParams.delete("time");
    if (/^\d{1,3}$/.test(party)) url.searchParams.set("partySize", party);
    else url.searchParams.delete("partySize");
    iframe.setAttribute("src", url.href);
  });

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === "function") {
      return window.CSS.escape(value);
    }
    return value.replace(/["\\]/g, "\\$&");
  }
})();
