(function () {
  var el = wp.element.createElement;
  var registerBlockType = wp.blocks.registerBlockType;
  var useBlockProps = wp.blockEditor.useBlockProps;
  var InspectorControls = wp.blockEditor.InspectorControls;
  var PanelBody = wp.components.PanelBody;
  var SelectControl = wp.components.SelectControl;
  var ToggleControl = wp.components.ToggleControl;
  var TextControl = wp.components.TextControl;
  var RangeControl = wp.components.RangeControl;
  var Placeholder = wp.components.Placeholder;
  var Button = wp.components.Button;
  var Fragment = wp.element.Fragment;

  var data = window.platzeoBlockData || {};
  var i18n = data.i18n || {};

  // Strings are German in the source and translated in PHP
  // (includes/block-strings.php), so one .mo file serves PHP and JS.
  function __(text) {
    return i18n[text] || text;
  }

  // Theme, language and compact mode chosen on the plugin's settings page
  // apply to every block that makes no choice of its own.
  var siteDefaults = data.defaults || {};

  function inheritLabel(key) {
    return siteDefaults[key]
      ? __("Wie in den Plugin-Einstellungen")
      : __("Wie im platzeo Dashboard");
  }

  function getRestaurantName(slug) {
    var restaurants = data.restaurants || [];
    for (var i = 0; i < restaurants.length; i++) {
      if (restaurants[i].slug === slug) {
        return restaurants[i].name;
      }
    }
    return slug || __("Restaurant");
  }

  function getRestaurantOptions(current) {
    var restaurants = data.restaurants || [];
    var options = [{ label: __("Standard-Restaurant aus den Einstellungen"), value: "" }];
    var found = !current;
    for (var i = 0; i < restaurants.length; i++) {
      if (restaurants[i].slug === current) found = true;
      options.push({
        label: restaurants[i].name,
        value: restaurants[i].slug,
      });
    }
    // A slug typed by hand or from another connection stays selectable.
    if (!found) options.push({ label: current, value: current });
    return options;
  }

  function EditBookingForm(props) {
    var attributes = props.attributes;
    var setAttributes = props.setAttributes;
    var blockProps = useBlockProps();

    var restaurantSlug =
      attributes.restaurant ||
      (data.defaults && data.defaults.default_restaurant) ||
      "";

    // The booking form itself needs no connection (it is public). Without a
    // connection and without a restaurant there is nothing to show, though.
    if (!data.connected && !restaurantSlug) {
      return el(
        "div",
        blockProps,
        el(
          Placeholder,
          {
            icon: "warning",
            label: __("platzeo ist nicht verbunden"),
            instructions: __(
              "Verbinden Sie Ihr platzeo Konto in den Plugin-Einstellungen, um diesen Block zu verwenden.",
            ),
          },
          el(
            Button,
            {
              variant: "primary",
              href: data.settingsUrl || "#",
            },
            __("Einstellungen öffnen"),
          ),
        ),
      );
    }

    var restaurantName = getRestaurantName(restaurantSlug);
    var siteCompact = !!Number(siteDefaults.compact);
    var sections = attributes.sections || "";
    // Activities and events exist in the hosted embed only.
    var mode = attributes.mode === "native" && !sections ? "native" : "iframe";

    var sidebar = el(
      InspectorControls,
      null,
      el(
        PanelBody,
        { title: __("Einstellungen"), initialOpen: true },
        el(SelectControl, {
          label: __("Restaurant"),
          value: attributes.restaurant || "",
          options: getRestaurantOptions(attributes.restaurant || ""),
          onChange: function (val) {
            setAttributes({ restaurant: val });
          },
        }),
        el(SelectControl, {
          label: __("Darstellung"),
          value: attributes.mode === "native" ? "native" : "iframe",
          options: [
            { label: __("iFrame (wie die platzeo Buchungsseite)"), value: "iframe" },
            { label: __("Nativ (direkt in der Seite, ohne iFrame)"), value: "native" },
          ],
          help:
            attributes.mode === "native" && sections
              ? __(
                  "Aktivitäten und Veranstaltungen gibt es nur im iFrame. Solange sie gewählt sind, wird das Formular als iFrame eingebunden.",
                )
              : mode === "iframe"
                ? __(
                    "Lädt die Buchungsseite Ihres Restaurants in einem automatisch mitwachsenden iFrame. Design-Einstellungen aus dem platzeo Dashboard werden 1:1 übernommen.",
                  )
                : __(
                    "Rendert das Formular direkt im Seiten-HTML, in der Schrift Ihrer Website. Farben, Texte und Felder kommen aus dem Dashboard; eigenes CSS und die Dashboard-Schrift nicht.",
                  ),
          onChange: function (val) {
            setAttributes({ mode: val === "native" ? "native" : "iframe" });
          },
        }),
        el(SelectControl, {
          label: __("Zusätzlich anzeigen"),
          value: sections,
          options: [
            { label: __("Nur die Tischreservierung"), value: "" },
            { label: __("Aktivitäten"), value: "activities" },
            { label: __("Veranstaltungen"), value: "events" },
            { label: __("Aktivitäten und Veranstaltungen"), value: "activities,events" },
          ],
          help: __(
            "Zeigt unter dem Formular die buchbaren Aktivitäten und die Veranstaltungen Ihres Restaurants.",
          ),
          onChange: function (val) {
            setAttributes({ sections: val });
          },
        }),
        el(SelectControl, {
          label: __("Theme"),
          value: attributes.theme || "",
          options: [
            { label: inheritLabel("theme"), value: "" },
            { label: __("Hell"), value: "light" },
            { label: __("Dunkel"), value: "dark" },
            { label: __("Automatisch (wie das Gerät des Gastes)"), value: "auto" },
          ],
          onChange: function (val) {
            setAttributes({ theme: val });
          },
        }),
        el(SelectControl, {
          label: __("Sprache"),
          value: attributes.lang || "",
          options: [
            { label: inheritLabel("language"), value: "" },
            { label: "Deutsch", value: "de" },
            { label: "English", value: "en" },
          ],
          onChange: function (val) {
            setAttributes({ lang: val });
          },
        }),
        el(ToggleControl, {
          label: __("Kompaktmodus"),
          help:
            siteCompact && !attributes.compact
              ? __("In den Plugin-Einstellungen für alle Formulare eingeschaltet.")
              : __("Blendet den Kopfbereich (Logo, Titel, Begrüßungstext) aus."),
          checked: !!attributes.compact || siteCompact,
          disabled: siteCompact && !attributes.compact,
          onChange: function (val) {
            setAttributes({ compact: !!val });
          },
        }),
        el(ToggleControl, {
          label: __("Ohne Karte (seamless)"),
          help: __(
            "Kein Hintergrund und keine Karte um das Formular – fügt sich direkt in Ihr Theme ein.",
          ),
          checked: !!attributes.seamless,
          onChange: function (val) {
            setAttributes({ seamless: !!val });
          },
        }),
        el(TextControl, {
          label: __("Primärfarbe"),
          help: __("HEX-Farbe, z. B. #14422b. Leer = Farbe aus dem platzeo Dashboard."),
          value: attributes.primary || "",
          onChange: function (val) {
            setAttributes({ primary: val });
          },
        }),
        mode === "iframe"
          ? el(RangeControl, {
              label: __("Mindesthöhe (px)"),
              help: __(
                "Anfangshöhe des iFrames, bis die Buchungsseite ihre tatsächliche Höhe meldet.",
              ),
              value: attributes.height,
              min: 200,
              max: 1200,
              step: 50,
              onChange: function (val) {
                setAttributes({ height: val });
              },
            })
          : null,
      ),
    );

    var preview = el(
      "div",
      { className: "platzeo-booking-form-preview" },
      el(
        "div",
        { className: "platzeo-booking-form-preview__label" },
        __("platzeo Buchungsformular"),
      ),
      el(
        "div",
        { className: "platzeo-booking-form-preview__restaurant" },
        restaurantName + " · " + (mode === "native" ? __("nativ") : __("iFrame")),
      ),
      el(
        "div",
        { className: "platzeo-booking-form-preview__hint" },
        __("Das Formular erscheint auf der veröffentlichten Seite."),
      ),
    );

    return el(Fragment, null, sidebar, el("div", blockProps, preview));
  }

  registerBlockType("platzeo/booking-form", {
    edit: EditBookingForm,
    save: function () {
      return null;
    },
  });
})();
