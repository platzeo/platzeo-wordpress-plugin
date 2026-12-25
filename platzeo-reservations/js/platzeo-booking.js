/**
 * platzeo Booking Widget - Native DOM renderer (mode="native").
 *
 * Renders the restaurant's booking page (hero + card + 3-step form + done
 * state) directly into the page DOM. No iframe needed. Honours the design
 * settings returned by `GET /api/booking/<slug>` so it matches the hosted
 * booking page as closely as a standalone widget can.
 *
 * Usage:
 *   <div data-platzeo-booking
 *        data-platzeo-id="platzeo-1"
 *        data-slug="my-restaurant"
 *        data-api-base="https://platzeo.de"
 *        data-primary="#14422b"      (optional, overrides restaurant colour)
 *        data-theme="light|dark|auto" (optional, overrides restaurant themeMode)
 *        data-lang="de|en"           (optional, overrides bookingLanguage)
 *        data-compact="1"            (optional, hides the hero)
 *        data-seamless="1">          (optional, no outer card / background)
 *   </div>
 *   <script src="platzeo-booking.js"></script>
 *
 * @package platzeo_Reservations
 * @since   1.1.0
 */
(function () {
  "use strict";

  /* ── SVG Icons ── */
  var SVG_OPEN =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  var ICON = {
    chevronLeft: SVG_OPEN + '<polyline points="15 18 9 12 15 6"/></svg>',
    chevronRight: SVG_OPEN + '<polyline points="9 18 15 12 9 6"/></svg>',
    check: SVG_OPEN + '<polyline points="20 6 9 17 4 12"/></svg>',
    mail:
      SVG_OPEN +
      '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
    calendarX:
      SVG_OPEN +
      '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="m14 14-4 4"/><path d="m10 14 4 4"/></svg>',
    minus: SVG_OPEN + '<path d="M5 12h14"/></svg>',
    plus: SVG_OPEN + '<path d="M5 12h14"/><path d="M12 5v14"/></svg>',
    mapPin:
      SVG_OPEN +
      '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    utensils:
      SVG_OPEN +
      '<path d="m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8"/><path d="M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7"/><path d="m2.1 21.8 6.4-6.3"/><path d="m19 5-7 7"/></svg>',
    phone:
      SVG_OPEN +
      '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
  };

  /*
   * Fonts: the dashboard font is named in the font stack, but this script
   * does not fetch it. The hosted booking page serves its fonts itself; a
   * widget inside somebody else's website would have to load them from a
   * third party (Google Fonts), which sends every visitor's IP address there
   * without consent. If the website already provides the font, it is used;
   * otherwise the website's own font applies. Use mode="iframe" for the exact
   * dashboard font.
   */
  var BOOKING_FONTS = ["Inter", "DM Sans", "Playfair Display", "Lora", "Space Grotesk"];

  /* ── Strings (mirrors web/lib/booking-i18n.tsx) ── */
  var STRINGS = {
    de: {
      htmlLang: "de",
      loading: "Wird geladen…",
      loadError: "Buchungsformular konnte nicht geladen werden.",
      bookingTitle: "Tisch reservieren",
      embedUnavailable: "Buchung derzeit nicht verfügbar",
      phoneAvailable: "Telefonisch erreichbar:",
      contactRestaurant: "Bitte wenden Sie sich direkt an das Restaurant.",
      noBookingHere:
        "Unter dieser Adresse ist keine Online-Reservierung eingerichtet. Bitte wenden Sie sich direkt an das Restaurant.",
      persons: "Personen",
      person: "Person",
      date: "Datum",
      time: "Uhrzeit",
      next: "Weiter",
      back: "Zurück",
      change: "Ändern",
      reserveNow: "Jetzt reservieren",
      sending: "Wird gesendet…",
      checkingAvailability: "Verfügbarkeit wird geprüft…",
      noTimes: "Keine verfügbaren Zeiten für dieses Datum.",
      pickAnother: "Bitte wählen Sie ein anderes Datum.",
      noAvailability: function (n) {
        return (
          "Leider sind keine Termine für " +
          n +
          (n === 1 ? " Person" : " Personen") +
          " verfügbar."
        );
      },
      tryAnotherSize: "Bitte versuchen Sie eine andere Personenanzahl.",
      firstName: "Vorname",
      lastName: "Nachname",
      email: "E-Mail",
      phoneLabel: "Telefon",
      phoneOptional: "Telefon (optional)",
      occasionOptional: "Anlass (optional)",
      pleaseSelect: "Bitte wählen",
      notesLabel: "Besondere Wünsche",
      notesAdd: "+ Besondere Wünsche hinzufügen",
      notesPlaceholder: "Allergien, besondere Wünsche…",
      namePlaceholderFirst: "Maria",
      namePlaceholderLast: "Müller",
      emailPlaceholder: "maria@beispiel.de",
      phonePlaceholder: "+49 151 …",
      summaryDate: "Datum",
      summaryTime: "Zeit",
      summaryPersons: "Personen",
      summaryName: "Name",
      summaryEmail: "E-Mail",
      summaryPhone: "Telefon",
      summaryOccasion: "Anlass",
      summaryNotes: "Wünsche",
      confirmTitle: "Reservierung bestätigt!",
      confirmBody: function (email) {
        return (
          "Bestätigung gesendet an <strong>" +
          email +
          "</strong>. Wir freuen uns auf Sie!"
        );
      },
      pendingTitle: "Anfrage gesendet!",
      pendingBody: function (email) {
        return (
          "Ihre Anfrage wurde gesendet. Sie erhalten eine Bestätigung an <strong>" +
          email +
          "</strong>."
        );
      },
      verifyTitle: "E-Mail bestätigen",
      verifyBody: function (email) {
        return (
          "Wir haben Ihnen eine E-Mail an <strong>" +
          email +
          "</strong> gesendet. Bitte bestätigen Sie Ihre Reservierung innerhalb von 30 Minuten."
        );
      },
      anotherBooking: "Weitere Reservierung",
      timesUhr: "Uhr",
      months: [
        "Januar",
        "Februar",
        "März",
        "April",
        "Mai",
        "Juni",
        "Juli",
        "August",
        "September",
        "Oktober",
        "November",
        "Dezember",
      ],
      // Monday first, as on the hosted booking page.
      daysShort: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
      prevMonth: "Vorheriger Monat",
      nextMonth: "Nächster Monat",
      noAvailabilityMonth: function (n) {
        return (
          "In diesem Monat ist für " +
          n +
          (n === 1 ? " Person" : " Personen") +
          " kein Termin frei. Bitte blättern Sie weiter oder ändern Sie die Personenzahl."
        );
      },
      fewerPersons: "Eine Person weniger",
      morePersons: "Eine Person mehr",
      mailSentTo: function (email) {
        return "Eine E-Mail dazu geht an " + email + ".";
      },
      requiredFieldNamed: function (label) {
        return "Bitte füllen Sie das Feld „" + label + "“ aus.";
      },
      requestNotice:
        "Für diese Reservierung senden Sie eine Anfrage. Das Restaurant prüft sie und bestätigt Ihnen den Tisch per E-Mail.",
      requestNow: "Anfrage senden",
      stepDone: "erledigt",
      impressum: "Impressum",
      privacy: "Datenschutz",
      poweredBy: "Powered by platzeo",
      stepDateTime: "Datum & Zeit",
      stepContact: "Kontakt",
      stepConfirm: "Bestätigung",
      acceptTermsPrefix: "Ich akzeptiere die ",
      acceptTermsLink: "AGB",
      newsletterDefault: "Ich möchte den Newsletter erhalten",
      requiredAccept: "Bitte stimmen Sie den AGB zu.",
      requiredField: "Dieses Feld ist erforderlich.",
      firstNameRequired: "Vorname ist erforderlich",
      lastNameRequired: "Nachname ist erforderlich",
      emailRequired: "E-Mail ist erforderlich",
      phoneRequired: "Telefon ist erforderlich",
      emailInvalid: "E-Mail-Adresse ist ungültig",
      slotsError: "Fehler beim Laden der Zeiten.",
      reserveError: "Reservierung fehlgeschlagen. Bitte versuchen Sie es erneut.",
      occasions: ["Geburtstag", "Jubiläum", "Geschäftsessen", "Date", "Sonstiges"],
    },
    en: {
      htmlLang: "en",
      loading: "Loading…",
      loadError: "The booking form could not be loaded.",
      bookingTitle: "Reserve a table",
      embedUnavailable: "Booking currently unavailable",
      phoneAvailable: "Reach us by phone:",
      contactRestaurant: "Please contact the restaurant directly.",
      noBookingHere: "No online booking is set up at this address. Please contact the restaurant directly.",
      persons: "guests",
      person: "guest",
      date: "Date",
      time: "Time",
      next: "Next",
      back: "Back",
      change: "Change",
      reserveNow: "Book now",
      sending: "Sending…",
      checkingAvailability: "Checking availability…",
      noTimes: "No times available on this date.",
      pickAnother: "Please pick a different date.",
      noAvailability: function (n) {
        return "No availability for " + n + (n === 1 ? " guest." : " guests.");
      },
      tryAnotherSize: "Please try a different party size.",
      firstName: "First name",
      lastName: "Last name",
      email: "Email",
      phoneLabel: "Phone",
      phoneOptional: "Phone (optional)",
      occasionOptional: "Occasion (optional)",
      pleaseSelect: "Please select",
      notesLabel: "Special requests",
      notesAdd: "+ Add special requests",
      notesPlaceholder: "Allergies, special requests…",
      namePlaceholderFirst: "Maria",
      namePlaceholderLast: "Miller",
      emailPlaceholder: "maria@example.com",
      phonePlaceholder: "+49 151 …",
      summaryDate: "Date",
      summaryTime: "Time",
      summaryPersons: "Guests",
      summaryName: "Name",
      summaryEmail: "Email",
      summaryPhone: "Phone",
      summaryOccasion: "Occasion",
      summaryNotes: "Requests",
      confirmTitle: "Reservation confirmed!",
      confirmBody: function (email) {
        return (
          "Confirmation sent to <strong>" +
          email +
          "</strong>. We can't wait to host you!"
        );
      },
      pendingTitle: "Request sent!",
      pendingBody: function (email) {
        return (
          "Your request has been sent. You'll receive a confirmation at <strong>" +
          email +
          "</strong>."
        );
      },
      verifyTitle: "Confirm your email",
      verifyBody: function (email) {
        return (
          "We sent an email to <strong>" +
          email +
          "</strong>. Please confirm your reservation within 30 minutes."
        );
      },
      anotherBooking: "Another reservation",
      timesUhr: "",
      months: [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ],
      daysShort: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
      prevMonth: "Previous month",
      nextMonth: "Next month",
      noAvailabilityMonth: function (n) {
        return (
          "No date is free for " +
          n +
          (n === 1 ? " person" : " people") +
          " this month. Please go to another month or change the party size."
        );
      },
      fewerPersons: "One person fewer",
      morePersons: "One person more",
      mailSentTo: function (email) {
        return "An e-mail about it goes to " + email + ".";
      },
      requiredFieldNamed: function (label) {
        return "Please fill in the field “" + label + "”.";
      },
      requestNotice:
        "For this reservation you send a request. The restaurant will check it and confirm your table by e-mail.",
      requestNow: "Send request",
      stepDone: "done",
      impressum: "Legal notice",
      privacy: "Privacy policy",
      poweredBy: "Powered by platzeo",
      stepDateTime: "Date & Time",
      stepContact: "Contact",
      stepConfirm: "Confirmation",
      acceptTermsPrefix: "I accept the ",
      acceptTermsLink: "terms",
      newsletterDefault: "I would like to receive the newsletter",
      requiredAccept: "Please accept the terms.",
      requiredField: "This field is required.",
      firstNameRequired: "First name is required",
      lastNameRequired: "Last name is required",
      emailRequired: "E-mail is required",
      phoneRequired: "Phone is required",
      emailInvalid: "This e-mail address is not valid",
      slotsError: "Could not load available times.",
      reserveError: "Reservation failed. Please try again.",
      occasions: ["Birthday", "Anniversary", "Business dinner", "Date", "Other"],
    },
  };

  /*
   * Server error codes -> guest-facing messages (mirrors the table-booking
   * part of web/lib/booking-errors.ts). The API answers in the restaurant's
   * booking language; a widget that runs in the other language (data-lang)
   * translates by code so the guest never sees mixed languages.
   */
  function plural(n, one, many) {
    return n + " " + (Number(n) === 1 ? one : many);
  }

  var ERRORS = {
    de: {
      RESTAURANT_NOT_FOUND: "Restaurant nicht gefunden",
      BOOKING_DISABLED: "Online-Reservierungen sind derzeit nicht möglich",
      RATE_LIMITED: "Zu viele Anfragen – bitte versuchen Sie es in Kürze erneut",
      INVALID_JSON: "Ungültige Anfrage",
      VALIDATION_FAILED: "Bitte überprüfen Sie Ihre Eingaben",
      MISSING_PARAMETERS: "Erforderliche Angaben fehlen",
      INVALID_PARAMETERS: "Ungültige Angaben",
      INTERNAL_ERROR: "Ein unerwarteter Fehler ist aufgetreten – bitte versuchen Sie es erneut",
      INVALID_DATE: "Ungültiges Datum",
      DATE_IN_PAST: "Das gewählte Datum liegt in der Vergangenheit",
      INVALID_PARTY_SIZE: "Ungültige Personenanzahl",
      PARTY_SIZE_TOO_LARGE: function (p) {
        return p.max != null
          ? "Maximal " + plural(p.max, "Person", "Personen") + " pro Reservierung"
          : "Die gewählte Personenzahl ist zu groß";
      },
      TOO_SOON: function (p) {
        return p.hours != null && Number(p.hours) > 0
          ? "Reservierungen sind nur bis " +
              plural(p.hours, "Stunde", "Stunden") +
              " im Voraus möglich – bitte wählen Sie eine spätere Zeit"
          : "Diese Uhrzeit liegt zu kurzfristig – bitte wählen Sie eine spätere Zeit";
      },
      TOO_FAR_AHEAD: function (p) {
        return p.days != null
          ? "Reservierungen sind maximal " + plural(p.days, "Tag", "Tage") + " im Voraus möglich"
          : "Das gewählte Datum liegt zu weit in der Zukunft";
      },
      RESTAURANT_CLOSED: "An diesem Tag ist das Restaurant geschlossen",
      OUTSIDE_OPENING_HOURS: "Zu dieser Uhrzeit ist keine Reservierung möglich",
      SLOT_NOT_AVAILABLE: "Diese Uhrzeit ist leider nicht mehr verfügbar",
      NO_TABLES_AVAILABLE: "Für diese Uhrzeit ist leider kein Tisch mehr frei",
      NO_TABLES_FOR_PARTY_SIZE: "Für diese Personenanzahl ist kein Tisch verfügbar",
      EVENT_BLOCKED: "Zu dieser Zeit findet eine Veranstaltung statt",
      CUSTOM_FIELD_REQUIRED: function (p) {
        return p.label != null ? "Bitte füllen Sie das Feld „" + p.label + "“ aus" : "";
      },
    },
    en: {
      RESTAURANT_NOT_FOUND: "Restaurant not found",
      BOOKING_DISABLED: "Online reservations are currently not available",
      RATE_LIMITED: "Too many requests – please try again in a moment",
      INVALID_JSON: "Invalid request",
      VALIDATION_FAILED: "Please check your details",
      MISSING_PARAMETERS: "Required details are missing",
      INVALID_PARAMETERS: "Invalid details",
      INTERNAL_ERROR: "Something went wrong – please try again",
      INVALID_DATE: "Invalid date",
      DATE_IN_PAST: "The selected date is in the past",
      INVALID_PARTY_SIZE: "Invalid party size",
      PARTY_SIZE_TOO_LARGE: function (p) {
        return p.max != null
          ? "Maximum " + plural(p.max, "guest", "guests") + " per reservation"
          : "The selected party size is too large";
      },
      TOO_SOON: function (p) {
        return p.hours != null && Number(p.hours) > 0
          ? "Reservations must be made at least " +
              plural(p.hours, "hour", "hours") +
              " in advance – please choose a later time"
          : "This time is too soon – please choose a later time";
      },
      TOO_FAR_AHEAD: function (p) {
        return p.days != null
          ? "Reservations can be made up to " + plural(p.days, "day", "days") + " in advance"
          : "The selected date is too far in the future";
      },
      RESTAURANT_CLOSED: "The restaurant is closed on this day",
      OUTSIDE_OPENING_HOURS: "Reservations are not possible at this time",
      SLOT_NOT_AVAILABLE: "This time is no longer available",
      NO_TABLES_AVAILABLE: "Unfortunately no table is available at this time",
      NO_TABLES_FOR_PARTY_SIZE: "No table is available for this party size",
      EVENT_BLOCKED: "An event is taking place at this time",
      CUSTOM_FIELD_REQUIRED: function (p) {
        return p.label != null ? "Please fill in the field “" + p.label + "”" : "";
      },
    },
  };

  var FIELD_ERRORS = {
    de: {
      REQUIRED: "Bitte füllen Sie dieses Feld aus",
      TOO_LONG: function (p) {
        return "Höchstens " + p.max + " Zeichen";
      },
      TOO_SHORT: function (p) {
        return "Mindestens " + p.min + " Zeichen";
      },
      TOO_SMALL: function (p) {
        return "Mindestens " + p.min;
      },
      TOO_LARGE: function (p) {
        return "Höchstens " + p.max;
      },
      INVALID_EMAIL: "Bitte geben Sie eine gültige E-Mail-Adresse ein",
      INVALID_PHONE: "Bitte geben Sie eine gültige Telefonnummer ein",
      INVALID_DATE: "Ungültiges Datum",
      INVALID_TIME: "Ungültige Uhrzeit",
      INVALID: "Ungültige Eingabe",
    },
    en: {
      REQUIRED: "Please fill in this field",
      TOO_LONG: function (p) {
        return "No more than " + p.max + " characters";
      },
      TOO_SHORT: function (p) {
        return "At least " + p.min + " characters";
      },
      TOO_SMALL: function (p) {
        return "At least " + p.min;
      },
      TOO_LARGE: function (p) {
        return "No more than " + p.max;
      },
      INVALID_EMAIL: "Please enter a valid e-mail address",
      INVALID_PHONE: "Please enter a valid phone number",
      INVALID_DATE: "Invalid date",
      INVALID_TIME: "Invalid time",
      INVALID: "Invalid input",
    },
  };

  /** Message for a failed API call in the widget language. */
  function translateError(err, lang, fallback) {
    if (err && err.code && ERRORS[lang] && ERRORS[lang][err.code]) {
      var entry = ERRORS[lang][err.code];
      if (typeof entry === "string") return entry;
      var text = entry(err.params && typeof err.params === "object" ? err.params : {});
      if (text) return text;
    }
    // Unknown code or a network failure: the server text if there is one.
    if (err && err.serverMessage) return err.serverMessage;
    return fallback;
  }

  /** Per-field messages of a VALIDATION_FAILED answer, in the widget language. */
  function translateFieldErrors(body, lang) {
    var out = {};
    if (!body || typeof body !== "object") return out;
    if (body.errors && typeof body.errors === "object") {
      Object.keys(body.errors).forEach(function (field) {
        if (typeof body.errors[field] === "string" && body.errors[field].trim()) {
          out[field] = body.errors[field];
        }
      });
    }
    if (body.fieldErrors && typeof body.fieldErrors === "object") {
      Object.keys(body.fieldErrors).forEach(function (field) {
        var fe = body.fieldErrors[field];
        var entry = fe && FIELD_ERRORS[lang] ? FIELD_ERRORS[lang][fe.code] : null;
        if (!entry) return;
        out[field] = typeof entry === "string" ? entry : entry(fe.params || {});
      });
    }
    return out;
  }

  /* ── DOM helpers ── */

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] === null || attrs[k] === undefined) return;
        if (k === "className") node.className = attrs[k];
        else if (k === "innerHTML") node.innerHTML = attrs[k];
        else if (k.indexOf("on") === 0)
          node.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
        else if (k === "disabled") {
          if (attrs[k]) node.disabled = true;
        } else node.setAttribute(k, attrs[k]);
      });
    }
    if (typeof children === "string") node.textContent = children;
    else if (Array.isArray(children))
      children.forEach(function (c) {
        if (c) node.appendChild(c);
      });
    else if (children instanceof Node) node.appendChild(children);
    return node;
  }

  function escapeHtml(str) {
    var div = document.createElement("div");
    div.textContent = str == null ? "" : String(str);
    return div.innerHTML;
  }

  function padTwo(n) {
    return n < 10 ? "0" + n : "" + n;
  }

  function daysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
  }

  /** Column of the 1st in a week that starts on Monday (0 = Monday … 6 = Sunday). */
  function firstDayOfMonth(year, month) {
    return (new Date(year, month, 1).getDay() + 6) % 7;
  }

  /**
   * Today in the restaurant's time zone as "YYYY-MM-DD". A guest in another
   * time zone books the restaurant's days, not the days of their own clock.
   */
  function restaurantToday() {
    try {
      var parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Berlin",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(new Date());
      var map = {};
      parts.forEach(function (p) {
        map[p.type] = p.value;
      });
      if (map.year && map.month && map.day) {
        return map.year + "-" + map.month + "-" + map.day;
      }
    } catch (err) {
      /* fall through to the device date */
    }
    var d = new Date();
    return d.getFullYear() + "-" + padTwo(d.getMonth() + 1) + "-" + padTwo(d.getDate());
  }

  /** "YYYY-MM-DD" plus n days, as "YYYY-MM-DD". */
  function addDays(dateStr, n) {
    var p = dateStr.split("-");
    var d = new Date(Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10) + n));
    return d.getUTCFullYear() + "-" + padTwo(d.getUTCMonth() + 1) + "-" + padTwo(d.getUTCDate());
  }

  /**
   * Image addresses in the public payload are paths on the platform
   * ("/photos/x.webp"). Inside a website they have to be absolute, or the
   * browser asks the website for them.
   */
  function resolveUrl(base, value) {
    if (!value || typeof value !== "string") return "";
    try {
      var url = new URL(value, base + "/");
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
    } catch (err) {
      return "";
    }
  }

  function isHttpUrl(value) {
    return typeof value === "string" && /^https?:\/\//i.test(value.trim());
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  /** "2026-09-09" -> "9. September 2026" (de) / "September 9, 2026" (en). */
  function formatDate(dateStr, lang, t) {
    var parts = dateStr.split("-");
    var day = parseInt(parts[2], 10);
    var month = parseInt(parts[1], 10) - 1;
    var year = parts[0];
    if (lang === "en") return t.months[month] + " " + day + ", " + year;
    return day + ". " + t.months[month] + " " + year;
  }

  function timeLabel(time, t) {
    return t.timesUhr ? time + " " + t.timesUhr : time;
  }

  function personsLabel(n, t) {
    return n + " " + (n === 1 ? t.person : t.persons);
  }

  /* ── Colour helpers (same maths as the hosted booking page) ── */

  function isValidHex(hex) {
    return /^#[0-9a-fA-F]{6}$/.test(hex);
  }

  function normaliseHex(value) {
    if (!value) return "";
    var v = String(value).trim();
    if (v.charAt(0) !== "#") v = "#" + v;
    if (/^#[0-9a-fA-F]{3}$/.test(v)) {
      v = "#" + v[1] + v[1] + v[2] + v[2] + v[3] + v[3];
    }
    return isValidHex(v) ? v.toLowerCase() : "";
  }

  function hexToRgb(hex) {
    var h = hex.replace("#", "");
    return [
      parseInt(h.substring(0, 2), 16),
      parseInt(h.substring(2, 4), 16),
      parseInt(h.substring(4, 6), 16),
    ];
  }

  function rgbToHex(r, g, b) {
    function c(n) {
      var s = n.toString(16);
      return s.length === 1 ? "0" + s : s;
    }
    return "#" + c(r) + c(g) + c(b);
  }

  function luminance(hex) {
    var rgb = hexToRgb(hex).map(function (ch) {
      var s = ch / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }

  function lightenHex(hex, amount) {
    var rgb = hexToRgb(hex);
    return rgbToHex(
      Math.round(rgb[0] + (255 - rgb[0]) * amount),
      Math.round(rgb[1] + (255 - rgb[1]) * amount),
      Math.round(rgb[2] + (255 - rgb[2]) * amount),
    );
  }

  function darkenHex(hex, amount) {
    var rgb = hexToRgb(hex);
    return rgbToHex(
      Math.round(rgb[0] * (1 - amount)),
      Math.round(rgb[1] * (1 - amount)),
      Math.round(rgb[2] * (1 - amount)),
    );
  }

  function contrastRatio(a, b) {
    var la = luminance(a);
    var lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }

  /**
   * The primary colour as text on a surface: moved towards white (dark
   * surface) or black (light surface) until it reaches 4.5:1. A dark brand
   * colour used to be unreadable as text in the dark theme.
   */
  function readableOn(primary, surface, towardsWhite) {
    var c = primary;
    for (var i = 0; i < 24 && contrastRatio(c, surface) < 4.5; i++) {
      c = towardsWhite ? lightenHex(c, 0.1) : darkenHex(c, 0.1);
    }
    return c;
  }

  /**
   * Restaurant-defined custom fields (max 3, see reserve API). Each carries a
   * stable `id` in the public payload; answers are kept and sent by id, so
   * two fields with the same label stay two fields. A payload without ids
   * (older platform build) gets ids from the position.
   */
  function getCustomFields(config) {
    if (!config || !Array.isArray(config.customFields)) return [];
    return config.customFields
      .filter(function (f) {
        return f && typeof f.label === "string" && f.label.trim();
      })
      .slice(0, 3)
      .map(function (f, i) {
        var hasId = typeof f.id === "string" && f.id;
        return {
          id: hasId ? f.id : "pos-" + (i + 1),
          hasServerId: !!hasId,
          label: f.label,
          type: f.type,
          required: !!f.required,
          options: f.options,
        };
      });
  }

  /** Trimmed options without blanks and repeats. */
  function usableOptions(list) {
    var seen = {};
    return (Array.isArray(list) ? list : [])
      .map(function (o) {
        return typeof o === "string" ? o.trim() : "";
      })
      .filter(function (o) {
        if (!o || seen[o]) return false;
        seen[o] = true;
        return true;
      });
  }

  /* ── Funnel tracking (mirrors sendTrack in components/booking/booking-form.tsx) ── */

  var SESSION_KEY = "platzeo:bk_sid";

  // Restaurants (slugs) whose `view` this page load has already sent.
  var viewSent = {};

  function randomId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID().replace(/-/g, "");
    }
    return (
      Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 14)
    );
  }

  function getSessionId() {
    try {
      var existing = window.sessionStorage.getItem(SESSION_KEY);
      if (existing) return existing;
      var next = randomId();
      window.sessionStorage.setItem(SESSION_KEY, next);
      return next;
    } catch (err) {
      return randomId();
    }
  }

  /**
   * Cross-origin from the website to the platform. `navigator.sendBeacon`
   * always sends credentials, and a credentialed JSON request is refused by
   * the platform's `Access-Control-Allow-Origin: *`, so every event was lost.
   * A keepalive fetch without credentials passes and survives navigation.
   */
  function sendTrack(base, slug, payload) {
    var url = base + "/api/booking/" + encodeURIComponent(slug) + "/track";
    try {
      fetch(url, {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(function () {});
    } catch (err) {
      /* ignore */
    }
  }

  /* ── API helpers ── */

  function parseResponse(res) {
    if (!res.ok) {
      return res
        .json()
        .catch(function () {
          return {};
        })
        .then(function (b) {
          // Error responses are `{ error, code, params? }`; `error` is in the
          // restaurant's language, `code` lets the widget use its own.
          var e = new Error((b && b.error) || res.statusText || "Error");
          e.serverMessage = (b && typeof b.error === "string" && b.error) || "";
          e.code = b && b.code;
          e.params = b && b.params;
          e.body = b;
          e.status = res.status;
          throw e;
        });
    }
    return res.json();
  }

  function apiGet(base, path) {
    return fetch(base + path, {
      method: "GET",
      credentials: "omit",
      headers: { Accept: "application/json" },
    }).then(parseResponse);
  }

  function apiPost(base, path, body) {
    return fetch(base + path, {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then(parseResponse);
  }

  /* ── Widget constructor ── */

  var FIELD_LIMITS = { firstName: 100, lastName: 100, email: 254, phone: 50, notes: 1000, custom: 500 };

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(value);
    return String(value).replace(/["\\\]]/g, "\\$&");
  }

  function platzeoBooking(container) {
    var self = this;
    this.container = container;
    this.id = container.getAttribute("data-platzeo-id") || "default";
    // Prefix for DOM ids: unique per widget, so two forms on one page do not share ids.
    this.uid = "pz-" + this.id.replace(/[^a-zA-Z0-9_-]/g, "");
    this.slug = container.getAttribute("data-slug") || "";
    this.apiBase = (
      container.getAttribute("data-api-base") || "https://platzeo.de"
    ).replace(/\/$/, "");

    // Shortcode / block overrides (empty = use restaurant settings).
    this.attrPrimary = normaliseHex(container.getAttribute("data-primary") || "");
    this.attrTheme = container.getAttribute("data-theme") || "";
    this.attrLang = container.getAttribute("data-lang") || "";
    this.compact = isTruthyAttr(container.getAttribute("data-compact"));
    this.seamless = isTruthyAttr(container.getAttribute("data-seamless"));

    // Resolved after config load.
    this.lang = this.attrLang === "en" ? "en" : "de";
    this.t = STRINGS[this.lang];
    this.theme = "light";

    // State
    this.step = "datetime"; // datetime | guest | confirm
    this.done = false;
    this.reservationStatus = "confirmed";
    this.verificationRequired = false;

    this.booking = {
      date: "",
      time: "",
      partySize: 2,
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      notes: "",
      occasion: "",
      customFields: {}, // { [field id]: value } - configured per restaurant
      newsletterOptIn: false,
      acceptedTerms: false,
    };

    // The month the restaurant is in.
    this.today = restaurantToday();
    this.calMonth = {
      year: parseInt(this.today.slice(0, 4), 10),
      month: parseInt(this.today.slice(5, 7), 10) - 1,
    };
    this.slots = [];
    this.slotsLoading = false;
    this.slotsError = null;
    this.submitError = null;
    this.submitting = false;
    this.errors = {};
    this.showNotes = false;
    this.availableDays = {};
    this.availabilityLoading = false;
    this.availabilityError = null;
    this.availabilityLoaded = false;
    this.autoAdvanced = false;
    // The party size the calendar and the times were asked for. It follows
    // the chosen size after a short pause, so tapping "+" four times asks once.
    this.fetchPartySize = 2;
    this.partyTimer = null;

    // Restaurant config (loaded from API)
    this.config = null;
    this.loading = true;
    this.loadError = null;
    this.notFound = false;

    this.sessionId = getSessionId();

    container.classList.add("platzeo-widget");
    if (this.attrPrimary) {
      container.style.setProperty("--pz-primary", this.attrPrimary);
    }

    // Load restaurant config, then render. With a language of its own the
    // form asks for it, so an error (an unknown restaurant) comes in it.
    apiGet(
      this.apiBase,
      "/api/booking/" +
        encodeURIComponent(this.slug) +
        (this.attrLang === "en" || this.attrLang === "de" ? "?lang=" + this.attrLang : ""),
    )
      .then(function (data) {
        self.config = data || {};
        self.loading = false;
        self.applyConfig();
        self.render();
        if (!self.isClosed()) {
          self.fetchAvailability();
          // Which page the form sits on: address without query string and
          // fragment (they can carry personal data of the website's visitor).
          // One view per restaurant and page load: a page that shows the form
          // twice (content and sidebar) was counted as two visits.
          if (!viewSent[self.slug]) {
            viewSent[self.slug] = true;
            self.track("view", {
              referrer: String(window.location.origin + window.location.pathname).slice(0, 2000),
            });
          }
          self.track("step_changed", { step: self.step });
          // Same first event as the iframe embed sends.
          self.emit("platzeo:step-changed", { step: self.step });
        }
      })
      .catch(function (err) {
        self.loading = false;
        self.loadError = translateError(err, self.lang, "");
        // A restaurant the platform does not know (a typo in the shortcode,
        // a restaurant that has left): the same neutral panel as the hosted
        // embed, not an error line.
        self.notFound = !!err && (err.status === 404 || err.code === "RESTAURANT_NOT_FOUND");
        // Without a restaurant there is no booking language: the form's own
        // language, else the language of the website.
        if (!self.attrLang) {
          self.lang = /^de/i.test(document.documentElement.lang || "") ? "de" : "en";
          self.t = STRINGS[self.lang];
          self.container.setAttribute("lang", self.t.htmlLang);
        }
        self.render();
      });

    this.render();
  }

  /**
   * The form's language for the platform's answers (`&lang=de|en`): error
   * sentences and words come in it. The widget still translates every known
   * error code itself, so a platform that does not know the parameter (it
   * ignores it) gives the same texts as before; the parameter matters for a
   * code the widget does not know yet.
   */
  platzeoBooking.prototype.langParam = function () {
    return "&lang=" + (this.lang === "en" ? "en" : "de");
  };

  function isTruthyAttr(v) {
    return v !== null && v !== "" && v !== "0" && v !== "false";
  }

  /** One closed state: the restaurant's own switch and every other reason. */
  platzeoBooking.prototype.isClosed = function () {
    var c = this.config;
    return !!c && (c.bookingPageActive === false || c.bookingOpen === false);
  };

  /* ── Config -> design tokens ── */

  platzeoBooking.prototype.applyConfig = function () {
    var c = this.config;
    var root = this.container;

    // Language: shortcode attr > restaurant bookingLanguage > de
    var lang = this.attrLang || c.bookingLanguage || "de";
    this.lang = lang === "en" ? "en" : "de";
    this.t = STRINGS[this.lang];
    root.setAttribute("lang", this.t.htmlLang);

    // Theme: shortcode attr > restaurant themeMode > light. A seamless widget
    // sits on the website's own background and never follows the device:
    // "auto" means light there (same rule as the hosted embed).
    var theme = this.attrTheme || c.themeMode || "light";
    if (theme !== "dark" && theme !== "auto") theme = "light";
    if (this.seamless && theme === "auto") theme = "light";
    this.theme = theme;
    root.classList.remove("platzeo-widget--dark", "platzeo-widget--auto");
    if (theme === "dark") root.classList.add("platzeo-widget--dark");
    if (theme === "auto") root.classList.add("platzeo-widget--auto");
    root.style.colorScheme =
      theme === "dark" ? "dark" : theme === "auto" ? "light dark" : "light";

    // Images are paths on the platform; make them absolute for this page.
    this.logoUrl = resolveUrl(this.apiBase, c.logoUrl);
    this.heroImageUrl = resolveUrl(this.apiBase, c.heroImageUrl);

    // Primary colour + derived tokens
    var primary = this.attrPrimary || normaliseHex(c.primaryColor) || "#14422b";
    var isLightPrimary = luminance(primary) > 0.4;
    var hasHeroImage = !!this.heroImageUrl;
    var vars = {
      "--pz-primary": primary,
      "--pz-primary-container": isLightPrimary
        ? darkenHex(primary, 0.15)
        : lightenHex(primary, 0.25),
      "--pz-primary-hover": darkenHex(primary, 0.2),
      "--pz-on-primary": isLightPrimary ? "#1a1a1a" : "#ffffff",
      "--pz-primary-text-light": readableOn(primary, "#f5f7f8", false),
      "--pz-primary-text-dark": readableOn(primary, "#1e2528", true),
      "--pz-hero-text": hasHeroImage || !isLightPrimary ? "#ffffff" : "#1a1a1a",
      "--pz-hero-text-muted":
        hasHeroImage || !isLightPrimary
          ? "rgba(255,255,255,0.75)"
          : "rgba(26,26,26,0.7)",
      "--pz-hero-text-faint":
        hasHeroImage || !isLightPrimary
          ? "rgba(255,255,255,0.6)"
          : "rgba(26,26,26,0.5)",
      "--pz-hero-glass":
        hasHeroImage || !isLightPrimary
          ? "rgba(255,255,255,0.15)"
          : "rgba(0,0,0,0.08)",
    };
    Object.keys(vars).forEach(function (k) {
      root.style.setProperty(k, vars[k]);
    });

    // Font family: named in the stack, never fetched from a third party
    // (see the note at BOOKING_FONTS).
    if (typeof c.fontFamily === "string" && BOOKING_FONTS.indexOf(c.fontFamily) !== -1) {
      var inherited = "";
      try {
        inherited = window.getComputedStyle(root.parentNode || document.body).fontFamily || "";
      } catch (err) {
        inherited = "";
      }
      var stack = '"' + c.fontFamily + '", ' + (inherited || "system-ui, sans-serif");
      root.style.setProperty("--pz-font", stack);
      root.style.setProperty("--pz-font-display", stack);
    }

    // Corner radius (hosted: md = r, lg = 1.25r, xl = 1.5r)
    if (typeof c.cornerRadius === "number" && isFinite(c.cornerRadius)) {
      var r = clamp(c.cornerRadius, 0, 24);
      root.style.setProperty("--pz-radius", r + "px");
      root.style.setProperty("--pz-radius-lg", r * 1.25 + "px");
      root.style.setProperty("--pz-radius-xl", r * 1.5 + "px");
    }

    // Button style: filled (default) | outlined | soft
    root.classList.remove(
      "platzeo-widget--btn-outlined",
      "platzeo-widget--btn-soft",
    );
    if (c.buttonStyle === "outlined") root.classList.add("platzeo-widget--btn-outlined");
    if (c.buttonStyle === "soft") root.classList.add("platzeo-widget--btn-soft");

    // Calendar paging stops at the restaurant's current month and at the end
    // of its booking window.
    this.firstMonthIndex = this.calMonth.year * 12 + this.calMonth.month;
    var last =
      typeof c.maxAdvanceDays === "number" && c.maxAdvanceDays > 0
        ? addDays(this.today, c.maxAdvanceDays)
        : null;
    this.lastMonthIndex = last
      ? parseInt(last.slice(0, 4), 10) * 12 + (parseInt(last.slice(5, 7), 10) - 1)
      : this.firstMonthIndex + 24;
  };

  /* ── Events / tracking ── */

  platzeoBooking.prototype.track = function (event, extra) {
    if (!this.sessionId || !this.slug) return;
    var payload = { sessionId: this.sessionId, event: event };
    if (extra) {
      Object.keys(extra).forEach(function (k) {
        if (extra[k] !== undefined && extra[k] !== "") payload[k] = extra[k];
      });
    }
    sendTrack(this.apiBase, this.slug, payload);
  };

  platzeoBooking.prototype.emit = function (type, detail) {
    var data = { type: type, id: this.id, slug: this.slug };
    if (detail) {
      Object.keys(detail).forEach(function (k) {
        data[k] = detail[k];
      });
    }
    document.dispatchEvent(new CustomEvent(type, { detail: data }));
  };

  platzeoBooking.prototype.setStep = function (step) {
    if (this.step === step) return;
    this.step = step;
    this.render();
    this.focusStepStart();
    this.emit("platzeo:step-changed", { step: step });
    this.track("step_changed", { step: step });
  };

  /** After a step change: keep the top of the form in view and focus it. */
  platzeoBooking.prototype.focusStepStart = function () {
    var card = this.container.querySelector(".pz-card");
    if (!card) return;
    try {
      var rect = card.getBoundingClientRect();
      if (rect.top < 0 || rect.top > window.innerHeight * 0.6) {
        card.scrollIntoView({ block: "start", behavior: "auto" });
      }
    } catch (err) {
      /* older browsers */
    }
    var heading = card.querySelector(".pz-heading");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      try {
        heading.focus({ preventScroll: true });
      } catch (err) {
        heading.focus();
      }
    }
  };

  /* ── Render ── */

  /**
   * Rebuilds the widget. The control that had the focus gets it back (matched
   * by its `data-pz-key`), so a keyboard user who presses "+" or picks a day
   * does not start again at the top of the page.
   */
  platzeoBooking.prototype.render = function () {
    var root = this.container;
    var active = document.activeElement;
    var focusKey = null;
    if (active && active !== document.body && root.contains(active)) {
      focusKey = active.getAttribute("data-pz-key");
    }

    root.innerHTML = "";

    var shell = el("div", {
      className: "pz-shell" + (this.seamless ? " pz-shell--seamless" : ""),
    });

    // Hero (unless compact) - only once the config is known.
    if (this.config && !this.compact) {
      shell.appendChild(this.renderHero());
    }

    var card = el("div", { className: "pz-card" });

    if (this.loading) {
      card.appendChild(this.renderLoading(this.t.loading));
    } else if (!this.config && this.notFound) {
      card.appendChild(this.renderNotFound());
    } else if (!this.config) {
      card.appendChild(
        el(
          "p",
          { className: "pz-error-msg", role: "alert" },
          this.t.loadError + (this.loadError ? " (" + this.loadError + ")" : ""),
        ),
      );
    } else if (this.isClosed()) {
      card.appendChild(this.renderInactive());
    } else {
      card.appendChild(
        el(
          "h2",
          { className: "pz-heading" },
          this.config.formHeading || this.t.bookingTitle,
        ),
      );

      if (this.done) {
        card.appendChild(this.renderDone());
      } else {
        card.appendChild(this.renderSteps());
        if (this.step === "datetime") card.appendChild(this.renderDatetime());
        else if (this.step === "guest") card.appendChild(this.renderGuest());
        else if (this.step === "confirm") card.appendChild(this.renderConfirm());

        if (this.config.footerText) {
          card.appendChild(
            el("p", { className: "pz-footer" }, this.config.footerText),
          );
        }
      }
    }

    var body = el("div", { className: "pz-body" });
    body.appendChild(card);
    if (this.config) {
      var legal = this.renderLegal();
      if (legal) body.appendChild(legal);
    }
    shell.appendChild(body);
    root.appendChild(shell);

    if (focusKey) {
      var next = root.querySelector('[data-pz-key="' + cssEscape(focusKey) + '"]');
      if (next && !next.disabled) {
        try {
          next.focus({ preventScroll: true });
        } catch (err) {
          next.focus();
        }
      }
    }
  };

  /* ── Hero ── */

  platzeoBooking.prototype.renderHero = function () {
    var c = this.config;
    var style =
      c.heroStyle === "fullwidth" ||
      c.heroStyle === "compact" ||
      c.heroStyle === "sidebyside"
        ? c.heroStyle
        : "gradient";
    var heroImage = this.heroImageUrl;
    var hasImage = !!heroImage;

    // Content block shared by all variants
    var content = el("div", { className: "pz-hero-content" });
    var titleRow = el("div", { className: "pz-hero-title-row" });
    var logo = el("div", { className: "pz-hero-logo" });
    if (this.logoUrl) {
      // Decorative next to the title, so no alt text is read twice.
      logo.appendChild(el("img", { src: this.logoUrl, alt: "" }));
    } else {
      logo.innerHTML = ICON.utensils;
    }
    titleRow.appendChild(logo);
    titleRow.appendChild(
      el("p", { className: "pz-hero-title" }, c.pageTitle || c.name || ""),
    );
    content.appendChild(titleRow);

    if (c.welcomeText || c.description) {
      content.appendChild(
        el("p", { className: "pz-hero-text" }, c.welcomeText || c.description),
      );
    }
    if (c.address) {
      var addr = el("div", { className: "pz-hero-address" });
      var pin = el("span", { className: "pz-hero-pin", "aria-hidden": "true" });
      pin.innerHTML = ICON.mapPin;
      addr.appendChild(pin);
      addr.appendChild(el("span", null, c.address));
      content.appendChild(addr);
    }

    var hero = el("div", {
      className:
        "pz-hero pz-hero--" + style + (hasImage ? " pz-hero--has-image" : ""),
    });

    if (style === "sidebyside" && hasImage) {
      var img = el("div", { className: "pz-hero-side-img" });
      img.style.backgroundImage = "url(" + JSON.stringify(heroImage) + ")";
      hero.appendChild(img);
      var body = el("div", { className: "pz-hero-side-body" });
      body.appendChild(content);
      hero.appendChild(body);
      return hero;
    }

    var bg = el("div", { className: "pz-hero-bg" });
    if (hasImage) {
      bg.style.backgroundImage = "url(" + JSON.stringify(heroImage) + ")";
      bg.appendChild(el("div", { className: "pz-hero-overlay" }));
    } else {
      bg.className += " pz-hero-bg--pattern";
    }
    hero.appendChild(bg);
    var inner = el("div", { className: "pz-hero-body" });
    inner.appendChild(content);
    hero.appendChild(inner);
    return hero;
  };

  /* ── Legal footer (Impressum / Datenschutz / Powered by) ── */

  platzeoBooking.prototype.renderLegal = function () {
    var c = this.config;
    var t = this.t;
    var links = [];
    if (isHttpUrl(c.impressumUrl)) links.push({ href: c.impressumUrl.trim(), label: t.impressum });
    if (isHttpUrl(c.privacyUrl)) links.push({ href: c.privacyUrl.trim(), label: t.privacy });

    var wrap = el("div", { className: "pz-legal" });
    if (links.length) {
      var row = el("p", { className: "pz-legal-links" });
      links.forEach(function (l, i) {
        if (i > 0) row.appendChild(el("span", { "aria-hidden": "true" }, " · "));
        row.appendChild(
          el("a", { href: l.href, target: "_blank", rel: "noopener noreferrer" }, l.label),
        );
      });
      wrap.appendChild(row);
    }
    // The badge is drawn by CSS (a mask in the text colour, so it follows the
    // theme); the text stays in the link for screen readers.
    var powered = el("p", { className: "pz-legal-powered" });
    powered.appendChild(
      el(
        "a",
        { className: "pz-powered-badge", href: "https://platzeo.de", target: "_blank", rel: "noopener noreferrer" },
        el("span", { className: "pz-sr-only" }, t.poweredBy),
      ),
    );
    wrap.appendChild(powered);
    return wrap;
  };

  /* ── Step indicator ── */

  platzeoBooking.prototype.renderSteps = function () {
    var steps = ["datetime", "guest", "confirm"];
    var sl = this.config.stepLabels || {};
    var t = this.t;
    var labels = [
      sl.step1 || t.stepDateTime,
      sl.step2 || t.stepContact,
      sl.step3 || t.stepConfirm,
    ];
    var current = steps.indexOf(this.step);

    var wrap = el("div", { className: "pz-steps" });
    steps.forEach(function (s, i) {
      var stepEl = el("div", { className: "pz-step" });
      var inner = el("div", { className: "pz-step-inner" });

      var dotClass = "pz-step-dot ";
      if (i === current) dotClass += "pz-step-dot--active";
      else if (i < current) dotClass += "pz-step-dot--past";
      else dotClass += "pz-step-dot--future";

      // A step the guest has finished shows a tick instead of its number.
      var dot = el("div", { className: dotClass });
      if (i < current) {
        dot.innerHTML = ICON.check;
        dot.appendChild(el("span", { className: "pz-sr-only" }, i + 1 + " " + t.stepDone));
      } else {
        dot.textContent = "" + (i + 1);
      }
      inner.appendChild(dot);
      inner.appendChild(
        el(
          "span",
          {
            className:
              "pz-step-label " +
              (i === current ? "pz-step-label--active" : "pz-step-label--inactive"),
          },
          labels[i],
        ),
      );

      stepEl.appendChild(inner);
      if (i < 2) stepEl.appendChild(el("div", { className: "pz-step-line" }));
      wrap.appendChild(stepEl);
    });

    return wrap;
  };

  /* ── Loading / inactive ── */

  platzeoBooking.prototype.renderLoading = function (msg) {
    var wrap = el("div", { className: "pz-loading", role: "status" });
    wrap.appendChild(el("div", { className: "pz-spinner" }));
    wrap.appendChild(el("span", null, msg));
    return wrap;
  };

  /** No restaurant under this slug: the panel of the hosted embed's notice. */
  platzeoBooking.prototype.renderNotFound = function () {
    var wrap = el("div", { className: "pz-inactive" });
    var iconWrap = el("div", { className: "pz-inactive-icon", "aria-hidden": "true" });
    iconWrap.innerHTML = ICON.calendarX;
    wrap.appendChild(iconWrap);
    wrap.appendChild(el("h2", null, this.t.embedUnavailable));
    wrap.appendChild(el("p", null, this.t.noBookingHere));
    return wrap;
  };

  platzeoBooking.prototype.renderInactive = function () {
    var t = this.t;
    var wrap = el("div", { className: "pz-inactive" });
    var iconWrap = el("div", { className: "pz-inactive-icon", "aria-hidden": "true" });
    iconWrap.innerHTML = ICON.calendarX;
    wrap.appendChild(iconWrap);
    wrap.appendChild(el("h2", null, t.embedUnavailable));
    if (this.config.deactivationMessage) {
      wrap.appendChild(el("p", null, this.config.deactivationMessage));
    }
    if (this.config.phone) {
      var ph = el("div", { className: "pz-inactive-phone" });
      var ic = el("span", { className: "pz-inactive-phone-icon", "aria-hidden": "true" });
      ic.innerHTML = ICON.phone;
      ph.appendChild(ic);
      var line = el("span", null, t.phoneAvailable + " ");
      line.appendChild(
        el(
          "a",
          { href: "tel:" + String(this.config.phone).replace(/[^\d+]/g, ""), className: "pz-link" },
          this.config.phone,
        ),
      );
      ph.appendChild(line);
      wrap.appendChild(ph);
    } else {
      // Never an empty panel: say where to turn instead.
      var contact = el("p", null, t.contactRestaurant);
      if (this.config.address) {
        contact.appendChild(el("br"));
        contact.appendChild(el("strong", null, this.config.address));
      }
      wrap.appendChild(contact);
    }
    return wrap;
  };

  /* ── Step 1: Date & Time ── */

  platzeoBooking.prototype.isRequest = function () {
    var time = this.booking.time;
    return (
      !!time &&
      this.slots.some(function (s) {
        return s && s.time === time && s.requestMode;
      })
    );
  };

  platzeoBooking.prototype.renderDatetime = function () {
    var self = this;
    var t = this.t;
    var stack = el("div", { className: "pz-stack" });

    // Party size
    var partySection = el("div");
    partySection.appendChild(el("p", { className: "pz-label" }, t.persons));
    partySection.appendChild(this.renderPartySize());
    stack.appendChild(partySection);

    // Calendar, loading or error. The calendar stays when a month has no free
    // day, so the guest can always page on.
    if (this.availabilityLoading && Object.keys(this.availableDays).length === 0) {
      stack.appendChild(this.renderLoading(t.checkingAvailability));
    } else if (this.availabilityError) {
      stack.appendChild(el("p", { className: "pz-error-msg", role: "alert" }, this.availabilityError));
    } else {
      stack.appendChild(this.renderCalendar());
    }

    if (this.booking.date) {
      stack.appendChild(this.renderSlots());
    }

    // Continue button
    stack.appendChild(
      el(
        "button",
        {
          className: "pz-btn pz-btn--primary pz-btn--full",
          type: "button",
          "data-pz-key": "next",
          disabled:
            !this.booking.date ||
            !this.booking.time ||
            this.slotsLoading ||
            this.booking.partySize !== this.fetchPartySize,
          onClick: function () {
            self.setStep("guest");
          },
        },
        t.next,
      ),
    );

    return stack;
  };

  platzeoBooking.prototype.changePartySize = function (n) {
    var self = this;
    var max = this.config.maxPartySize || 8;
    if (n < 1 || n > max) return;
    // Day and time stay; they are taken back only if the new party size does
    // not fit them (see the two fetches).
    this.booking.partySize = n;
    this.render();
    this.track("party_size_selected", { partySize: n });
    if (this.partyTimer) window.clearTimeout(this.partyTimer);
    this.partyTimer = window.setTimeout(function () {
      self.partyTimer = null;
      if (self.fetchPartySize === self.booking.partySize) return;
      self.fetchPartySize = self.booking.partySize;
      self.fetchAvailability();
      if (self.booking.date) self.fetchSlots();
    }, 250);
  };

  /** Party-size picker, admin "guestCountStyle": buttons | dropdown | stepper. */
  platzeoBooking.prototype.renderPartySize = function () {
    var self = this;
    var t = this.t;
    var max = this.config.maxPartySize || 8;
    var variant = this.config.guestCountStyle || "buttons";
    var n;

    if (variant === "dropdown") {
      var select = el("select", {
        className: "pz-select",
        "data-pz-key": "party",
        "aria-label": t.persons,
        onChange: function (e) {
          self.changePartySize(parseInt(e.target.value, 10));
        },
      });
      for (n = 1; n <= max; n++) {
        var o = el("option", { value: "" + n }, personsLabel(n, t));
        if (n === this.booking.partySize) o.selected = true;
        select.appendChild(o);
      }
      return select;
    }

    if (variant === "stepper") {
      var stepper = el("div", { className: "pz-stepper" });
      stepper.appendChild(
        el("button", {
          className: "pz-stepper-btn",
          type: "button",
          innerHTML: ICON.minus,
          "aria-label": t.fewerPersons,
          "data-pz-key": "party-minus",
          disabled: this.booking.partySize <= 1,
          onClick: function () {
            self.changePartySize(self.booking.partySize - 1);
          },
        }),
      );
      stepper.appendChild(
        el(
          "span",
          { className: "pz-stepper-value", "aria-live": "polite" },
          "" + this.booking.partySize,
        ),
      );
      stepper.appendChild(
        el("button", {
          className: "pz-stepper-btn",
          type: "button",
          innerHTML: ICON.plus,
          "aria-label": t.morePersons,
          "data-pz-key": "party-plus",
          disabled: this.booking.partySize >= max,
          onClick: function () {
            self.changePartySize(self.booking.partySize + 1);
          },
        }),
      );
      return stepper;
    }

    // default: buttons
    var btns = el("div", { className: "pz-party-sizes" });
    for (n = 1; n <= max; n++) {
      (function (size) {
        btns.appendChild(
          el(
            "button",
            {
              className:
                "pz-party-btn " +
                (self.booking.partySize === size
                  ? "pz-party-btn--active"
                  : "pz-party-btn--inactive"),
              type: "button",
              "aria-pressed": self.booking.partySize === size ? "true" : "false",
              "data-pz-key": "party-" + size,
              onClick: function () {
                self.changePartySize(size);
              },
            },
            "" + size,
          ),
        );
      })(n);
    }
    return btns;
  };

  /* ── Calendar ── */

  platzeoBooking.prototype.selectDate = function (dateStr) {
    this.booking.date = dateStr;
    this.booking.time = "";
    this.fetchSlots();
    this.render();
    this.track("date_selected", {
      date: dateStr,
      partySize: this.booking.partySize,
    });
  };

  platzeoBooking.prototype.renderCalendar = function () {
    var self = this;
    var t = this.t;
    var y = this.calMonth.year;
    var m = this.calMonth.month;
    var today = this.today;
    var monthIndex = y * 12 + m;

    var section = el("div");
    section.appendChild(el("p", { className: "pz-label" }, t.date));

    var cal = el("div", {
      className: "pz-calendar" + (this.availabilityLoading ? " pz-calendar--busy" : ""),
      "aria-busy": this.availabilityLoading ? "true" : "false",
    });

    // Header
    var header = el("div", { className: "pz-cal-header" });
    header.appendChild(
      el("button", {
        className: "pz-cal-nav",
        type: "button",
        innerHTML: ICON.chevronLeft,
        "aria-label": t.prevMonth,
        "data-pz-key": "cal-prev",
        disabled: monthIndex <= this.firstMonthIndex,
        onClick: function () {
          self.shiftMonth(-1);
        },
      }),
    );
    header.appendChild(
      el("span", { className: "pz-cal-title", "aria-live": "polite" }, t.months[m] + " " + y),
    );
    header.appendChild(
      el("button", {
        className: "pz-cal-nav",
        type: "button",
        innerHTML: ICON.chevronRight,
        "aria-label": t.nextMonth,
        "data-pz-key": "cal-next",
        disabled: monthIndex >= this.lastMonthIndex,
        onClick: function () {
          self.shiftMonth(1);
        },
      }),
    );
    cal.appendChild(header);

    // Grid
    var grid = el("div", { className: "pz-cal-grid" });

    t.daysShort.forEach(function (d) {
      grid.appendChild(el("div", { className: "pz-cal-day-name", "aria-hidden": "true" }, d));
    });

    var first = firstDayOfMonth(y, m);
    for (var e = 0; e < first; e++) {
      grid.appendChild(el("div", { className: "pz-cal-day pz-cal-day--empty" }));
    }

    var days = daysInMonth(y, m);
    for (var d = 1; d <= days; d++) {
      (function (day) {
        var dateStr = y + "-" + padTwo(m + 1) + "-" + padTwo(day);
        var isPast = dateStr < today;
        var isSelected = self.booking.date === dateStr;
        var hasAvail = !!self.availableDays[dateStr];
        var isUnavail = !isPast && !hasAvail;

        var cls = "pz-cal-day ";
        if (isSelected) cls += "pz-cal-day--selected";
        else if (isPast || isUnavail) cls += "pz-cal-day--disabled";
        else if (hasAvail) cls += "pz-cal-day--available";

        grid.appendChild(
          el(
            "button",
            {
              className: cls,
              type: "button",
              "aria-label": formatDate(dateStr, self.lang, t),
              "aria-pressed": isSelected ? "true" : "false",
              "data-pz-key": "day-" + dateStr,
              disabled: isPast || isUnavail,
              onClick: function () {
                self.selectDate(dateStr);
              },
            },
            "" + day,
          ),
        );
      })(d);
    }

    cal.appendChild(grid);

    if (Object.keys(this.availableDays).length === 0 && !this.availabilityLoading) {
      cal.appendChild(
        el(
          "p",
          { className: "pz-cal-empty", role: "status" },
          t.noAvailabilityMonth(this.booking.partySize),
        ),
      );
    }

    section.appendChild(cal);
    return section;
  };

  platzeoBooking.prototype.shiftMonth = function (delta) {
    var m = this.calMonth.month + delta;
    var y = this.calMonth.year;
    if (m < 0) {
      m = 11;
      y--;
    }
    if (m > 11) {
      m = 0;
      y++;
    }
    var index = y * 12 + m;
    if (index < this.firstMonthIndex || index > this.lastMonthIndex) return;
    this.calMonth = { year: y, month: m };
    this.availableDays = {};
    this.render();
    this.fetchAvailability();
  };

  /* ── Time slots ── */

  platzeoBooking.prototype.selectTime = function (time) {
    this.booking.time = time;
    this.render();
    this.track("time_selected", {
      date: this.booking.date,
      time: time,
      partySize: this.booking.partySize,
    });
  };

  /** Time-slot picker, admin "timeSlotStyle": buttons | dropdown | list. */
  platzeoBooking.prototype.renderSlots = function () {
    var self = this;
    var t = this.t;
    var section = el("div");

    if (this.slotsLoading) {
      return this.renderLoading(t.checkingAvailability);
    }

    if (this.slotsError) {
      return el("p", { className: "pz-error-msg", role: "alert" }, this.slotsError);
    }

    var available = this.slots.filter(function (s) {
      return s && s.available;
    });
    if (available.length === 0) {
      var empty = el("div", { className: "pz-empty" });
      empty.appendChild(el("p", null, t.noTimes));
      empty.appendChild(el("p", { className: "pz-empty-hint" }, t.pickAnother));
      return empty;
    }

    section.appendChild(el("p", { className: "pz-label" }, t.time));

    var variant = this.config.timeSlotStyle || "buttons";

    if (variant === "dropdown") {
      var select = el("select", {
        className: "pz-select",
        "data-pz-key": "time",
        "aria-label": t.time,
        onChange: function (e) {
          if (e.target.value) self.selectTime(e.target.value);
        },
      });
      select.appendChild(el("option", { value: "" }, t.pleaseSelect));
      available.forEach(function (slot) {
        var o = el("option", { value: slot.time }, timeLabel(slot.time, t));
        if (self.booking.time === slot.time) o.selected = true;
        select.appendChild(o);
      });
      section.appendChild(select);
    } else {
      var wrap = el("div", {
        className: variant === "list" ? "pz-slots pz-slots--list" : "pz-slots",
      });
      available.forEach(function (slot) {
        wrap.appendChild(
          el(
            "button",
            {
              className:
                "pz-slot-btn " +
                (variant === "list" ? "pz-slot-btn--list " : "") +
                (self.booking.time === slot.time
                  ? "pz-slot-btn--active"
                  : "pz-slot-btn--inactive"),
              type: "button",
              "aria-pressed": self.booking.time === slot.time ? "true" : "false",
              "data-pz-key": "slot-" + slot.time,
              onClick: function () {
                self.selectTime(slot.time);
              },
            },
            variant === "list" ? timeLabel(slot.time, t) : slot.time,
          ),
        );
      });
      section.appendChild(wrap);
    }

    // A time the restaurant takes as a request only: said before the last tap.
    if (this.isRequest()) {
      section.appendChild(el("p", { className: "pz-notice", role: "status" }, t.requestNotice));
    }
    return section;
  };

  /* ── Step 2: Guest details ── */

  platzeoBooking.prototype.guestStepComplete = function () {
    var b = this.booking;
    return !!(b.firstName && b.lastName && b.email && (b.phone || !this.phoneRequired()));
  };

  /** Does the restaurant ask for a phone number? The server refuses a booking without it then. */
  platzeoBooking.prototype.phoneRequired = function () {
    return this.config.phoneVisible !== false && this.config.phoneRequired === true;
  };

  /** Enable or disable "Weiter" on step 2 while the guest types (no re-render). */
  platzeoBooking.prototype.syncGuestNext = function () {
    var btn = this.container.querySelector('[data-pz-key="guest-next"]');
    if (btn) btn.disabled = !this.guestStepComplete();
  };

  platzeoBooking.prototype.renderGuest = function () {
    var self = this;
    var t = this.t;
    var c = this.config;
    // A real <form> with named fields and autocomplete tokens, so phones and
    // password managers offer the guest's details, and Enter goes on.
    var stack = el("form", {
      className: "pz-stack pz-form",
      novalidate: "novalidate",
      onSubmit: function (e) {
        e.preventDefault();
        if (self.validateGuestStep()) self.setStep("confirm");
      },
    });

    // Booking summary bar
    var bar = el("div", { className: "pz-summary-bar" });
    bar.appendChild(
      el(
        "span",
        null,
        formatDate(this.booking.date, this.lang, t) +
          " · " +
          timeLabel(this.booking.time, t) +
          " · " +
          personsLabel(this.booking.partySize, t),
      ),
    );
    bar.appendChild(
      el(
        "button",
        {
          type: "button",
          "data-pz-key": "change",
          onClick: function () {
            self.setStep("datetime");
          },
        },
        t.change,
      ),
    );
    stack.appendChild(bar);

    // Name fields
    var nameRow = el("div", { className: "pz-grid-2" });
    nameRow.appendChild(
      this.renderField("firstName", t.firstName, "text", t.namePlaceholderFirst),
    );
    nameRow.appendChild(
      this.renderField("lastName", t.lastName, "text", t.namePlaceholderLast),
    );
    stack.appendChild(nameRow);

    // Email
    stack.appendChild(this.renderField("email", t.email, "email", t.emailPlaceholder));

    // Phone
    if (c.phoneVisible !== false) {
      stack.appendChild(
        this.renderField("phone", this.phoneRequired() ? t.phoneLabel : t.phoneOptional, "tel", t.phonePlaceholder),
      );
    }

    // Occasion
    if (c.occasionVisible) {
      var occasionId = this.uid + "-occasion";
      var occasionField = el("div", { className: "pz-field", "data-pz-field": "occasion" });
      occasionField.appendChild(el("label", { for: occasionId }, t.occasionOptional));
      var options = usableOptions(c.occasionOptions);
      if (options.length === 0) options = t.occasions;
      var select = el("select", {
        className: "pz-select",
        id: occasionId,
        name: "occasion",
        "data-pz-key": "occasion",
        onChange: function (e) {
          self.booking.occasion = e.target.value;
        },
      });
      select.appendChild(el("option", { value: "" }, t.pleaseSelect));
      options.forEach(function (opt) {
        var o = el("option", { value: opt }, opt);
        if (self.booking.occasion === opt) o.selected = true;
        select.appendChild(o);
      });
      occasionField.appendChild(select);
      if (this.errors.occasion) {
        occasionField.appendChild(el("p", { className: "pz-error-text" }, this.errors.occasion));
      }
      stack.appendChild(occasionField);
    }

    // Custom fields (text / select) configured in the platzeo dashboard
    getCustomFields(c).forEach(function (cf) {
      stack.appendChild(self.renderCustomField(cf));
    });

    // Notes
    if (c.notesVisible !== false) {
      if (!this.showNotes) {
        stack.appendChild(
          el(
            "button",
            {
              className: "pz-notes-link",
              type: "button",
              "data-pz-key": "notes",
              onClick: function () {
                self.showNotes = true;
                self.render();
              },
            },
            t.notesAdd,
          ),
        );
      } else {
        var notesId = this.uid + "-notes";
        var notesField = el("div", { className: "pz-field", "data-pz-field": "notes" });
        notesField.appendChild(el("label", { for: notesId }, t.notesLabel));
        var ta = el("textarea", {
          className: "pz-textarea",
          id: notesId,
          name: "notes",
          rows: "3",
          maxlength: "" + FIELD_LIMITS.notes,
          placeholder: t.notesPlaceholder,
          // Same key as the link it replaces: the focus moves into the field.
          "data-pz-key": "notes",
          onInput: function (e) {
            self.booking.notes = e.target.value;
          },
        });
        ta.value = this.booking.notes;
        notesField.appendChild(ta);
        if (this.errors.notes) {
          notesField.appendChild(el("p", { className: "pz-error-text" }, this.errors.notes));
        }
        stack.appendChild(notesField);
      }
    }

    // Terms + newsletter opt-ins
    if (c.termsEnabled || c.newsletterEnabled) {
      var optins = el("div", { className: "pz-optins" });

      if (c.termsEnabled) {
        var termsWrap = el("div", { "data-pz-field": "terms" });
        var termsLabel = el("label", { className: "pz-checkbox" });
        var termsInput = el("input", {
          type: "checkbox",
          name: "terms",
          "data-pz-key": "terms",
          onChange: function (e) {
            self.booking.acceptedTerms = e.target.checked;
            if (e.target.checked) self.setFieldError("terms", null);
          },
        });
        termsInput.checked = this.booking.acceptedTerms;
        termsLabel.appendChild(termsInput);
        var termsText = el("span", null, t.acceptTermsPrefix);
        if (isHttpUrl(c.termsUrl)) {
          termsText.appendChild(
            el(
              "a",
              {
                href: c.termsUrl.trim(),
                target: "_blank",
                rel: "noopener noreferrer",
                className: "pz-link",
              },
              t.acceptTermsLink,
            ),
          );
        } else {
          termsText.appendChild(el("span", null, t.acceptTermsLink));
        }
        termsLabel.appendChild(termsText);
        termsWrap.appendChild(termsLabel);
        if (this.errors.terms) {
          termsWrap.appendChild(
            el("p", { className: "pz-error-text", role: "alert" }, this.errors.terms),
          );
        }
        optins.appendChild(termsWrap);
      }

      if (c.newsletterEnabled) {
        var nlLabel = el("label", { className: "pz-checkbox" });
        var nlInput = el("input", {
          type: "checkbox",
          name: "newsletter",
          "data-pz-key": "newsletter",
          onChange: function (e) {
            self.booking.newsletterOptIn = e.target.checked;
          },
        });
        nlInput.checked = this.booking.newsletterOptIn;
        nlLabel.appendChild(nlInput);
        nlLabel.appendChild(
          el(
            "span",
            null,
            c.newsletterLabel && c.newsletterLabel.trim()
              ? c.newsletterLabel
              : t.newsletterDefault,
          ),
        );
        optins.appendChild(nlLabel);
      }

      stack.appendChild(optins);
    }

    // Buttons
    var btnRow = el("div", { className: "pz-row pz-row--actions" });
    btnRow.appendChild(
      el(
        "button",
        {
          className: "pz-btn pz-btn--secondary",
          type: "button",
          "data-pz-key": "back",
          onClick: function () {
            self.setStep("datetime");
          },
        },
        t.back,
      ),
    );
    btnRow.appendChild(
      el(
        "button",
        {
          className: "pz-btn pz-btn--primary",
          type: "submit",
          "data-pz-key": "guest-next",
          disabled: !this.guestStepComplete(),
        },
        t.next,
      ),
    );
    stack.appendChild(btnRow);

    return stack;
  };

  platzeoBooking.prototype.renderField = function (name, label, type, placeholder) {
    var self = this;
    var id = this.uid + "-" + name;
    var field = el("div", { className: "pz-field", "data-pz-field": name });
    field.appendChild(el("label", { for: id }, label));
    var input = el("input", {
      className: "pz-input" + (this.errors[name] ? " pz-input--error" : ""),
      id: id,
      name: name,
      type: type,
      placeholder: placeholder,
      maxlength: "" + (FIELD_LIMITS[name] || 255),
      inputmode: type === "email" ? "email" : type === "tel" ? "tel" : null,
      required: name === "phone" && !this.phoneRequired() ? null : "required",
      "aria-invalid": this.errors[name] ? "true" : null,
      "data-pz-key": name,
      autocomplete:
        name === "firstName"
          ? "given-name"
          : name === "lastName"
            ? "family-name"
            : name === "email"
              ? "email"
              : name === "phone"
                ? "tel"
                : null,
      onInput: function (e) {
        self.booking[name] = e.target.value;
        self.syncGuestNext();
        // Gone while typing. Gone only when the field is left, it moved
        // "Weiter" up under the pointer and the click was lost.
        if (self.errors[name]) self.validateField(name, e.target.value);
      },
      onBlur: function (e) {
        self.validateField(name, e.target.value);
      },
    });
    input.value = this.booking[name];
    field.appendChild(input);
    if (this.errors[name]) {
      field.appendChild(el("p", { className: "pz-error-text" }, this.errors[name]));
    }
    return field;
  };

  /**
   * Render one restaurant-defined custom field.
   *
   * @param {Object} cf { id, label, type: "text"|"select", required, options }
   */
  platzeoBooking.prototype.renderCustomField = function (cf) {
    var self = this;
    var key = "cf:" + cf.id;
    var id = this.uid + "-cf-" + cf.id.replace(/[^a-zA-Z0-9_-]/g, "");
    var current = this.booking.customFields[cf.id] || "";
    var field = el("div", { className: "pz-field", "data-pz-field": key });
    field.appendChild(
      el("label", { for: id, className: "pz-label--wrap" }, cf.label + (cf.required ? " *" : "")),
    );

    var input;
    if (cf.type === "select") {
      input = el("select", {
        className: "pz-select" + (this.errors[key] ? " pz-input--error" : ""),
        id: id,
        name: "custom-" + cf.id,
        required: cf.required ? "required" : null,
        "data-pz-key": key,
        onChange: function (e) {
          self.setCustomField(cf.id, key, e.target.value);
        },
      });
      input.appendChild(el("option", { value: "" }, this.t.pleaseSelect));
      usableOptions(cf.options).forEach(function (opt) {
        var o = el("option", { value: opt }, opt);
        if (current === opt) o.selected = true;
        input.appendChild(o);
      });
    } else {
      input = el("input", {
        className: "pz-input" + (this.errors[key] ? " pz-input--error" : ""),
        id: id,
        name: "custom-" + cf.id,
        type: "text",
        maxlength: "" + FIELD_LIMITS.custom,
        required: cf.required ? "required" : null,
        "data-pz-key": key,
        onInput: function (e) {
          self.setCustomField(cf.id, key, e.target.value);
        },
      });
      input.value = current;
    }
    field.appendChild(input);

    if (this.errors[key]) {
      field.appendChild(el("p", { className: "pz-error-text" }, this.errors[key]));
    }
    return field;
  };

  platzeoBooking.prototype.setCustomField = function (fieldId, key, value) {
    this.booking.customFields[fieldId] = value;
    if (this.errors[key] && value.trim()) this.setFieldError(key, null);
  };

  /* ── Validation ── */

  /**
   * Set or clear the message of one field in place. The form is not rebuilt:
   * a rebuild on blur used to destroy the field the guest had just clicked
   * into, and the button under the pointer before the click arrived.
   */
  platzeoBooking.prototype.setFieldError = function (key, message) {
    if (message) this.errors[key] = message;
    else delete this.errors[key];

    var wrap = this.container.querySelector('[data-pz-field="' + cssEscape(key) + '"]');
    if (!wrap) return;
    var input = wrap.querySelector("input:not([type=checkbox]), select, textarea");
    var text = wrap.querySelector(".pz-error-text");
    if (message) {
      if (input) {
        input.classList.add("pz-input--error");
        input.setAttribute("aria-invalid", "true");
      }
      if (!text) {
        text = el("p", { className: "pz-error-text" });
        wrap.appendChild(text);
      }
      text.textContent = message;
    } else {
      if (input) {
        input.classList.remove("pz-input--error");
        input.removeAttribute("aria-invalid");
      }
      if (text) text.parentNode.removeChild(text);
    }
  };

  platzeoBooking.prototype.guestFieldError = function (name, value) {
    var t = this.t;
    var v = (value || "").trim();
    if (name === "firstName") return v ? null : t.firstNameRequired;
    if (name === "lastName") return v ? null : t.lastNameRequired;
    if (name === "email") {
      if (!v) return t.emailRequired;
      return isValidEmail(v) ? null : t.emailInvalid;
    }
    if (name === "phone" && this.phoneRequired()) return v ? null : t.phoneRequired;
    return null;
  };

  platzeoBooking.prototype.validateField = function (name, value) {
    if (["firstName", "lastName", "email", "phone"].indexOf(name) === -1) return;
    this.setFieldError(name, this.guestFieldError(name, value));
  };

  platzeoBooking.prototype.validateGuestStep = function () {
    var t = this.t;
    var self = this;
    var errs = {};
    ["firstName", "lastName", "email", "phone"].forEach(function (name) {
      var message = self.guestFieldError(name, self.booking[name]);
      if (message) errs[name] = message;
    });

    if (this.config.termsEnabled && !this.booking.acceptedTerms) {
      errs.terms = t.requiredAccept;
    }

    getCustomFields(this.config).forEach(function (cf) {
      if (cf.required && !(self.booking.customFields[cf.id] || "").trim()) {
        errs["cf:" + cf.id] = t.requiredFieldNamed(cf.label);
      }
    });

    this.errors = errs;
    var keys = Object.keys(errs);
    if (keys.length > 0) {
      this.render();
      // Take the guest to the first field (in reading order) that needs attention.
      if (this.step === "guest") {
        var firstError = this.container.querySelector("[data-pz-field] .pz-error-text");
        var wrap = firstError && firstError.closest ? firstError.closest("[data-pz-field]") : null;
        var first = wrap ? wrap.querySelector("input, select, textarea") : null;
        if (first) first.focus();
      }
      return false;
    }
    return true;
  };

  /* ── Step 3: Confirm ── */

  platzeoBooking.prototype.renderConfirm = function () {
    var self = this;
    var t = this.t;
    var stack = el("div", { className: "pz-stack" });
    var isRequest = this.isRequest();

    // Summary card
    var card = el("div", { className: "pz-summary-card" });
    var rows = [
      { label: t.summaryDate, value: formatDate(this.booking.date, this.lang, t) },
      { label: t.summaryTime, value: timeLabel(this.booking.time, t) },
      { label: t.summaryPersons, value: personsLabel(this.booking.partySize, t) },
      {
        label: t.summaryName,
        value: this.booking.firstName + " " + this.booking.lastName,
      },
      { label: t.summaryEmail, value: this.booking.email },
    ];
    if (this.booking.phone) rows.push({ label: t.summaryPhone, value: this.booking.phone });
    if (this.booking.occasion)
      rows.push({ label: t.summaryOccasion, value: this.booking.occasion });
    getCustomFields(this.config).forEach(function (cf) {
      var v = (self.booking.customFields[cf.id] || "").trim();
      if (v) rows.push({ label: cf.label, value: v });
    });
    if (this.booking.notes) rows.push({ label: t.summaryNotes, value: this.booking.notes });

    rows.forEach(function (r) {
      var row = el("div", { className: "pz-summary-row" });
      row.appendChild(el("span", { className: "pz-summary-label" }, r.label));
      row.appendChild(el("span", { className: "pz-summary-value" }, r.value));
      card.appendChild(row);
    });
    stack.appendChild(card);

    if (isRequest) {
      stack.appendChild(el("p", { className: "pz-notice" }, t.requestNotice));
    }

    // Submit error
    if (this.submitError) {
      stack.appendChild(el("p", { className: "pz-error-msg", role: "alert" }, this.submitError));
    }

    // Buttons
    var btnRow = el("div", { className: "pz-row pz-row--actions" });
    btnRow.appendChild(
      el(
        "button",
        {
          className: "pz-btn pz-btn--secondary",
          type: "button",
          "data-pz-key": "back",
          disabled: this.submitting,
          onClick: function () {
            self.setStep("guest");
          },
        },
        t.back,
      ),
    );

    if (this.submitting) {
      var submitBtn = el("button", {
        className: "pz-btn pz-btn--primary",
        type: "button",
        "data-pz-key": "reserve",
        disabled: true,
      });
      var spinWrap = el("span", { className: "pz-loading pz-loading--inline" });
      spinWrap.appendChild(el("span", { className: "pz-spinner" }));
      spinWrap.appendChild(el("span", null, t.sending));
      submitBtn.appendChild(spinWrap);
      btnRow.appendChild(submitBtn);
    } else {
      btnRow.appendChild(
        el(
          "button",
          {
            className: "pz-btn pz-btn--primary",
            type: "button",
            "data-pz-key": "reserve",
            onClick: function () {
              self.handleReserve();
            },
          },
          isRequest ? t.requestNow : t.reserveNow,
        ),
      );
    }
    stack.appendChild(btnRow);

    return stack;
  };

  /* ── Done ── */

  platzeoBooking.prototype.renderDone = function () {
    var self = this;
    var t = this.t;
    var c = this.config;
    var done = el("div", { className: "pz-done", role: "status" });

    var iconWrap = el("div", { className: "pz-done-icon", "aria-hidden": "true" });
    iconWrap.innerHTML = this.verificationRequired ? ICON.mail : ICON.check;
    done.appendChild(iconWrap);

    var kind = this.verificationRequired
      ? "verify"
      : this.reservationStatus === "pending"
        ? "pending"
        : "confirm";

    var title =
      kind === "verify" ? t.verifyTitle : kind === "pending" ? t.pendingTitle : t.confirmTitle;
    done.appendChild(el("h2", { tabindex: "-1" }, title));

    // Admin-supplied confirmation/pending messages override the default body.
    var customBody =
      kind === "pending" && c.pendingMsg
        ? c.pendingMsg
        : kind === "confirm" && c.confirmationMsg
          ? c.confirmationMsg
          : null;

    var desc = el("p");
    if (customBody) {
      desc.textContent = customBody;
    } else {
      var email = escapeHtml(this.booking.email);
      desc.innerHTML =
        kind === "verify"
          ? t.verifyBody(email)
          : kind === "pending"
            ? t.pendingBody(email)
            : t.confirmBody(email);
    }
    done.appendChild(desc);

    // A restaurant's own text replaces ours; the guest should still learn
    // that a mail is on its way, and to which address.
    if (customBody && this.booking.email) {
      done.appendChild(el("p", { className: "pz-done-mail" }, t.mailSentTo(this.booking.email)));
    }

    // Booking summary
    var summary = el("div", { className: "pz-summary-card pz-summary-card--done" });
    [
      { label: t.summaryDate, value: formatDate(this.booking.date, this.lang, t) },
      { label: t.summaryTime, value: timeLabel(this.booking.time, t) },
      { label: t.summaryPersons, value: "" + this.booking.partySize },
    ].forEach(function (r) {
      var row = el("div", { className: "pz-summary-row" });
      row.appendChild(el("span", { className: "pz-summary-label" }, r.label));
      row.appendChild(el("span", { className: "pz-summary-value" }, r.value));
      summary.appendChild(row);
    });
    done.appendChild(summary);

    done.appendChild(
      el(
        "button",
        {
          className: "pz-btn pz-btn--tertiary",
          type: "button",
          "data-pz-key": "another",
          onClick: function () {
            self.done = false;
            self.booking.date = "";
            self.booking.time = "";
            self.slots = [];
            self.submitError = null;
            self.step = "datetime";
            self.render();
            self.fetchAvailability();
            self.emit("platzeo:step-changed", { step: "datetime" });
            self.track("step_changed", { step: "datetime" });
          },
        },
        t.anotherBooking,
      ),
    );

    return done;
  };

  /* ── API calls ── */

  /** Online booking was closed while the form was open: show the panel. */
  platzeoBooking.prototype.showClosed = function () {
    this.config.bookingOpen = false;
    this.done = false;
    this.render();
  };

  platzeoBooking.prototype.fetchAvailability = function () {
    var self = this;
    var requestMonth = this.calMonth.year + "-" + this.calMonth.month;
    var requestSize = this.fetchPartySize;
    this.availabilityLoading = true;
    this.availabilityError = null;
    this.render();

    apiGet(
      this.apiBase,
      "/api/booking/" +
        encodeURIComponent(this.slug) +
        "/availability?year=" +
        this.calMonth.year +
        "&month=" +
        (this.calMonth.month + 1) +
        "&partySize=" +
        requestSize +
        this.langParam(),
    )
      .then(function (data) {
        // Ignore stale responses (month / party size changed meanwhile).
        if (
          requestMonth !== self.calMonth.year + "-" + self.calMonth.month ||
          requestSize !== self.fetchPartySize
        ) {
          return;
        }
        if (data && data.bookingOpen === false) {
          self.availabilityLoading = false;
          self.showClosed();
          return;
        }
        self.availableDays = {};
        ((data && data.availableDays) || []).forEach(function (d) {
          self.availableDays[d] = true;
        });
        self.availabilityLoading = false;
        self.availabilityLoaded = true;

        // The chosen day stays when it is still free for the new party size;
        // otherwise it is taken back.
        var prefix = self.calMonth.year + "-" + padTwo(self.calMonth.month + 1) + "-";
        if (
          self.booking.date &&
          self.booking.date.indexOf(prefix) === 0 &&
          !self.availableDays[self.booking.date]
        ) {
          self.booking.date = "";
          self.booking.time = "";
          self.slots = [];
        }

        // The first month a guest sees should have a free day: open on the
        // next one, once, when the current month has none.
        var monthIndex = self.calMonth.year * 12 + self.calMonth.month;
        if (!self.autoAdvanced && monthIndex === self.firstMonthIndex) {
          self.autoAdvanced = true;
          if (
            Object.keys(self.availableDays).length === 0 &&
            monthIndex < self.lastMonthIndex
          ) {
            self.shiftMonth(1);
            return;
          }
        }
        self.render();
      })
      .catch(function (err) {
        if (
          requestMonth !== self.calMonth.year + "-" + self.calMonth.month ||
          requestSize !== self.fetchPartySize
        ) {
          return;
        }
        self.availabilityLoading = false;
        if (err && err.code === "BOOKING_DISABLED") {
          self.showClosed();
          return;
        }
        self.availableDays = {};
        self.availabilityError = translateError(err, self.lang, self.t.slotsError);
        self.render();
      });
  };

  platzeoBooking.prototype.fetchSlots = function () {
    var self = this;
    if (!this.booking.date) {
      this.slots = [];
      return;
    }

    var requestKey = this.booking.date + "|" + this.fetchPartySize;
    this.slotsLoading = true;
    this.slotsError = null;
    this.slots = [];
    this.render();

    apiGet(
      this.apiBase,
      "/api/booking/" +
        encodeURIComponent(this.slug) +
        "/slots?date=" +
        encodeURIComponent(this.booking.date) +
        "&partySize=" +
        this.fetchPartySize +
        this.langParam(),
    )
      .then(function (data) {
        if (requestKey !== self.booking.date + "|" + self.fetchPartySize) return;
        self.slots = (data && data.slots) || [];
        self.slotsLoading = false;
        // The chosen time stays when it is still offered.
        if (
          self.booking.time &&
          !self.slots.some(function (s) {
            return s && s.available && s.time === self.booking.time;
          })
        ) {
          self.booking.time = "";
        }
        self.render();
      })
      .catch(function (err) {
        if (requestKey !== self.booking.date + "|" + self.fetchPartySize) return;
        self.slotsError = translateError(err, self.lang, self.t.slotsError);
        self.slotsLoading = false;
        self.render();
      });
  };

  platzeoBooking.prototype.handleReserve = function () {
    var self = this;
    if (this.submitting) return;
    if (!this.validateGuestStep()) {
      if (this.step !== "guest") this.setStep("guest");
      return;
    }

    this.submitting = true;
    this.submitError = null;
    this.render();

    var b = this.booking;
    var trackBase = { date: b.date, time: b.time, partySize: b.partySize };
    this.track("submit_started", trackBase);

    var payload = {
      date: b.date,
      time: b.time,
      partySize: b.partySize,
      firstName: b.firstName,
      lastName: b.lastName,
      email: b.email,
    };
    if (b.phone) payload.phone = b.phone;
    if (b.notes) payload.notes = b.notes;
    if (b.occasion) payload.occasion = b.occasion;

    // Custom fields: answers go by the field's id (the label is the
    // restaurant's text and may repeat). Only a platform build that sends no
    // ids yet gets the label instead.
    var answers = [];
    getCustomFields(this.config).forEach(function (cf) {
      var v = (b.customFields[cf.id] || "").trim();
      if (!v) return;
      v = v.slice(0, FIELD_LIMITS.custom);
      answers.push(cf.hasServerId ? { id: cf.id, value: v } : { label: cf.label, value: v });
    });
    if (answers.length) payload.customFields = answers;

    if (this.config.newsletterEnabled) {
      payload.newsletterOptIn = !!b.newsletterOptIn;
    }

    // The language of this form: the confirmation mail comes in it, not in
    // the restaurant's booking language (a platform build that does not know
    // the key ignores it).
    payload.lang = this.lang;

    apiPost(
      this.apiBase,
      "/api/booking/" + encodeURIComponent(this.slug) + "/reserve?" + this.langParam().slice(1),
      payload,
    )
      .then(function (result) {
        self.reservationStatus = (result && result.status) || "confirmed";
        self.verificationRequired = !!(result && result.verificationRequired);
        self.done = true;
        self.submitting = false;
        // Consent is given anew for the next booking.
        self.booking.acceptedTerms = false;
        self.booking.newsletterOptIn = false;
        self.render();
        var doneTitle = self.container.querySelector(".pz-done h2");
        if (doneTitle) {
          try {
            doneTitle.focus({ preventScroll: true });
          } catch (err) {
            doneTitle.focus();
          }
        }

        self.track("submit_succeeded", {
          date: b.date,
          time: b.time,
          partySize: b.partySize,
          meta: {
            status: self.reservationStatus,
            verificationRequired: self.verificationRequired,
            newsletterOptIn: !!payload.newsletterOptIn,
          },
        });

        // Same events as the iframe embed bridge. No guest data in the event:
        // any script on the page can listen to it.
        // Status as the iframe reports it: confirmed, pending (a request the
        // restaurant still accepts) or unverified (the guest confirms the
        // e-mail address first).
        self.emit("platzeo:booking-confirmed", {
          status: self.verificationRequired
            ? "unverified"
            : self.reservationStatus === "pending"
              ? "pending"
              : "confirmed",
          booking: { date: b.date, time: b.time, partySize: b.partySize },
        });
        self.emit("platzeo:step-changed", { step: "done" });
        self.track("step_changed", { step: "done" });
      })
      .catch(function (err) {
        self.submitError = translateError(err, self.lang, self.t.reserveError);
        self.submitting = false;

        // 400 VALIDATION_FAILED: put the server's per-field messages on the
        // matching inputs and go back to the guest step so they are visible.
        var mapped = {};
        if (err && err.body && (err.body.fieldErrors || err.body.errors)) {
          var texts = translateFieldErrors(err.body, self.lang);
          ["firstName", "lastName", "email", "phone", "notes", "occasion"].forEach(function (k) {
            if (typeof texts[k] === "string" && texts[k].trim()) {
              mapped[k] = self.guestFieldError(k, b[k]) || texts[k];
            }
          });
        }
        if (Object.keys(mapped).length > 0) {
          Object.keys(mapped).forEach(function (k) {
            self.errors[k] = mapped[k];
          });
          if (mapped.notes) self.showNotes = true;
          self.step = "guest";
          self.render();
          self.emit("platzeo:step-changed", { step: "guest" });
        } else {
          self.render();
        }

        self.track("submit_failed", {
          date: b.date,
          time: b.time,
          partySize: b.partySize,
          meta: { error: (err && (err.code || err.message)) || "unknown" },
        });

        // Booking was closed between page load and submit: show the panel.
        if (err && err.code === "BOOKING_DISABLED") self.showClosed();
      });
  };

  /**
   * Choose a slot from outside the form: a free time of
   * [platzeo_availability] on the same page (link_to="form"). The day, the
   * time and the party size are taken when they can be booked; the two
   * fetches then take back what is not free, as after a change of the party
   * size. A day outside the calendar's range is not taken.
   *
   * @param {string} date  YYYY-MM-DD
   * @param {string} time  HH:MM
   * @param {string} party Party size the time was offered for.
   */
  platzeoBooking.prototype.selectSlot = function (date, time, party) {
    if (!this.config || this.loading || this.done || this.isClosed()) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") || date < this.today) return;
    var y = parseInt(date.slice(0, 4), 10);
    var m = parseInt(date.slice(5, 7), 10) - 1;
    var monthIndex = y * 12 + m;
    if (monthIndex < this.firstMonthIndex || monthIndex > this.lastMonthIndex) return;
    var max = this.config.maxPartySize || 8;
    var n = parseInt(party, 10);
    // A party size the form does not take keeps the chosen one, without a time.
    var partyOk = !party || (n >= 1 && n <= max);
    if (party && partyOk) {
      this.booking.partySize = n;
      this.fetchPartySize = n;
    }
    if (this.partyTimer) {
      window.clearTimeout(this.partyTimer);
      this.partyTimer = null;
    }
    this.booking.date = date;
    this.booking.time = partyOk && /^\d{2}:\d{2}$/.test(time || "") ? time : "";
    this.calMonth = { year: y, month: m };
    this.autoAdvanced = true;
    if (this.step !== "datetime") {
      this.setStep("datetime");
    }
    this.fetchAvailability();
    this.fetchSlots();
  };

  // A free time with the form on this page: the browser jumps to the form
  // (`#platzeo-booking`), and the form takes the chip's slot.
  document.addEventListener("click", function (e) {
    var chip = e.target && e.target.closest ? e.target.closest('[data-action="open-form"][data-date]') : null;
    if (!chip) return;
    var target = document.getElementById("platzeo-booking");
    var widget = target && target._platzeoWidget;
    if (!widget || widget.slug !== chip.getAttribute("data-slug")) return;
    widget.selectSlot(
      chip.getAttribute("data-date") || "",
      chip.getAttribute("data-time") || "",
      chip.getAttribute("data-party") || "",
    );
  });

  /* ── Auto-init ── */

  function initAll() {
    var containers = document.querySelectorAll("[data-platzeo-booking]");
    Array.prototype.forEach.call(containers, function (c) {
      if (!c._platzeoWidget) {
        c._platzeoWidget = new platzeoBooking(c);
      }
    });
  }

  // Run on DOMContentLoaded or immediately if already loaded
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }

  // Expose for manual init
  window.platzeoBooking = platzeoBooking;
})();
