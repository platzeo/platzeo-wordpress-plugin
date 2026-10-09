/**
 * platzeo Admin - Settings page JavaScript.
 *
 * Handles the OAuth popup flow, API-key connection, and disconnect
 * actions.  All AJAX calls use the nonce provided via the localized
 * `platzeoAdmin` object; its `i18n` map carries the translated messages.
 *
 * @package platzeo_Reservations
 * @since   1.0.0
 */
(function () {
  "use strict";

  var strings = (window.platzeoAdmin && window.platzeoAdmin.i18n) || {};

  function t(key, fallback) {
    return strings[key] || fallback;
  }

  /* ----------------------------------------------------------------
   * Helpers
   * -------------------------------------------------------------- */

  /**
   * Perform an admin-ajax POST request.
   *
   * @param {string}   action   WordPress AJAX action name.
   * @param {Object}   [data]   Additional key/value pairs.
   * @param {Function} onSuccess Callback receiving the parsed JSON response.
   * @param {Function} [onError] Callback receiving an error message string.
   */
  function ajaxPost(action, data, onSuccess, onError) {
    var body = new URLSearchParams();
    body.set("action", action);
    body.set("nonce", platzeoAdmin.nonce);

    if (data) {
      Object.keys(data).forEach(function (key) {
        body.set(key, data[key]);
      });
    }

    fetch(platzeoAdmin.ajax_url, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      },
      body: body.toString(),
    })
      .then(function (response) {
        return response.json();
      })
      .then(function (json) {
        if (json && json.success) {
          onSuccess(json.data);
        } else {
          var msg =
            json && json.data && json.data.message
              ? json.data.message
              : t("unknownError", "Ein unbekannter Fehler ist aufgetreten.");
          if (typeof onError === "function") {
            onError(msg);
          }
        }
      })
      .catch(function () {
        if (typeof onError === "function") {
          onError(t("networkError", "Netzwerkfehler. Bitte versuchen Sie es erneut."));
        }
      });
  }

  /**
   * Display an inline error message next to a trigger element.
   *
   * @param {HTMLElement} anchor Element after which to show the error.
   * @param {string}      message Error text.
   */
  function showError(anchor, message) {
    // Remove any previous error.
    clearError(anchor);

    var el = document.createElement("span");
    el.className = "platzeo-inline-error";
    el.setAttribute("role", "alert");
    el.style.color = "#b32d2e";
    el.style.marginLeft = "10px";
    el.style.fontSize = "13px";
    el.textContent = message;
    anchor.parentNode.insertBefore(el, anchor.nextSibling);
  }

  /**
   * Remove the inline error for a given anchor.
   *
   * @param {HTMLElement} anchor
   */
  function clearError(anchor) {
    var existing = anchor.parentNode.querySelector(".platzeo-inline-error");
    if (existing) {
      existing.parentNode.removeChild(existing);
    }
  }

  /** Show a message in the notice area above the form. */
  function showNotice(message) {
    var box = document.getElementById("platzeo-connect-message");
    if (!box) return;
    var p = box.querySelector("p");
    if (p) p.textContent = message;
    box.style.display = message ? "" : "none";
  }

  function setBusy(button, busy) {
    button.disabled = !!busy;
    if (busy) button.setAttribute("aria-busy", "true");
    else button.removeAttribute("aria-busy");
  }

  /* ----------------------------------------------------------------
   * OAuth flow
   * -------------------------------------------------------------- */

  var oauthBtn = document.getElementById("platzeo-oauth-connect");

  if (oauthBtn) {
    oauthBtn.addEventListener("click", function (e) {
      e.preventDefault();
      clearError(oauthBtn);
      showNotice("");

      // Open the window inside the click, or popup blockers refuse it once
      // the request for the address has come back.
      var w = 600;
      var h = 760;
      var left = Math.max(0, (screen.width - w) / 2);
      var top = Math.max(0, (screen.height - h) / 2);
      var popup = window.open(
        "about:blank",
        "platzeo_oauth",
        "width=" + w + ",height=" + h + ",left=" + left + ",top=" + top + ",toolbar=no,menubar=no",
      );

      if (!popup) {
        showError(
          oauthBtn,
          t(
            "popupBlocked",
            "Das Anmeldefenster wurde blockiert. Bitte erlauben Sie Pop-ups für diese Seite und versuchen Sie es erneut.",
          ),
        );
        return;
      }

      try {
        popup.document.title = "platzeo";
        popup.document.body.textContent = t("connecting", "Verbindung wird hergestellt …");
      } catch (err) {
        /* not fatal */
      }

      setBusy(oauthBtn, true);

      ajaxPost(
        "platzeo_get_oauth_url",
        null,
        function (data) {
          setBusy(oauthBtn, false);
          if (!data || !data.url) {
            popup.close();
            showError(
              oauthBtn,
              t("noOauthUrl", "Die Adresse für die Anmeldung bei platzeo konnte nicht abgerufen werden."),
            );
            return;
          }
          popup.location.href = data.url;
        },
        function (msg) {
          setBusy(oauthBtn, false);
          popup.close();
          showError(oauthBtn, msg);
        },
      );
    });
  }

  // The OAuth popup ends on admin-post.php, which exchanges the code
  // server-side, stores the tokens and reports the outcome here.
  window.platzeoOAuthResult = function (result) {
    if (result && result.ok) {
      window.location.reload();
      return;
    }
    // The message is also kept server-side for one reload; show it now.
    showNotice((result && result.message) || t("unknownError", "Ein unbekannter Fehler ist aufgetreten."));
  };

  // Kept for a popup page rendered by plugin version 1.2.0 and older.
  window.platzeoOAuthSuccess = function () {
    window.location.reload();
  };

  /* ----------------------------------------------------------------
   * API key flow
   * -------------------------------------------------------------- */

  var apikeyBtn = document.getElementById("platzeo-apikey-connect");
  var apikeyInput = document.getElementById("platzeo-api-key");

  if (apikeyBtn && apikeyInput) {
    var connectWithKey = function () {
      var key = apikeyInput.value.trim();

      if (!key) {
        showError(apikeyBtn, t("apiKeyMissing", "Bitte geben Sie einen API-Schlüssel ein."));
        return;
      }

      clearError(apikeyBtn);
      setBusy(apikeyBtn, true);

      ajaxPost(
        "platzeo_connect_apikey",
        { api_key: key },
        function () {
          window.location.reload();
        },
        function (msg) {
          setBusy(apikeyBtn, false);
          showError(apikeyBtn, msg);
        },
      );
    };

    apikeyBtn.addEventListener("click", function (e) {
      e.preventDefault();
      connectWithKey();
    });

    // Enter in the key field connects; it must not submit the settings form.
    apikeyInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        connectWithKey();
      }
    });
  }

  /* ----------------------------------------------------------------
   * Disconnect
   * -------------------------------------------------------------- */

  var disconnectBtn = document.getElementById("platzeo-disconnect");

  if (disconnectBtn) {
    disconnectBtn.addEventListener("click", function (e) {
      e.preventDefault();

      var confirmed = window.confirm(
        t("confirmDisconnect", "Möchten Sie die Verbindung zu platzeo wirklich trennen?"),
      );
      if (!confirmed) {
        return;
      }

      setBusy(disconnectBtn, true);

      ajaxPost(
        "platzeo_disconnect",
        null,
        function () {
          window.location.reload();
        },
        function (msg) {
          setBusy(disconnectBtn, false);
          showError(disconnectBtn, msg);
        },
      );
    });
  }
})();
