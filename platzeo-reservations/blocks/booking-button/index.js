(function () {
  var el = wp.element.createElement;
  var registerBlockType = wp.blocks.registerBlockType;
  var useBlockProps = wp.blockEditor.useBlockProps;
  var InspectorControls = wp.blockEditor.InspectorControls;
  var BlockControls = wp.blockEditor.BlockControls;
  var AlignmentToolbar = wp.blockEditor.AlignmentToolbar;
  var PanelBody = wp.components.PanelBody;
  var SelectControl = wp.components.SelectControl;
  var TextControl = wp.components.TextControl;
  var ToggleControl = wp.components.ToggleControl;
  var Placeholder = wp.components.Placeholder;
  var Button = wp.components.Button;
  var Disabled = wp.components.Disabled;
  var Fragment = wp.element.Fragment;
  var ServerSideRender = wp.serverSideRender;

  var data = window.platzeoBlockData || {};
  var i18n = data.i18n || {};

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
    if (!found) options.push({ label: current, value: current });
    return options;
  }

  function EditBookingButton(props) {
    var attributes = props.attributes;
    var setAttributes = props.setAttributes;
    var blockProps = useBlockProps();

    var restaurantSlug =
      attributes.restaurant ||
      (data.defaults && data.defaults.default_restaurant) ||
      "";

    // The button needs no connection, only a restaurant to open.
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

    var alignment = attributes.alignment || "center";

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
        el(TextControl, {
          label: __("Button-Beschriftung"),
          value: attributes.label,
          placeholder: __("Tisch reservieren"),
          onChange: function (val) {
            setAttributes({ label: val });
          },
        }),
        el(SelectControl, {
          label: __("Stil"),
          value: attributes.buttonStyle,
          options: [
            { label: __("Ausgefüllt"), value: "filled" },
            { label: __("Umrandet"), value: "outlined" },
            { label: __("Nur Text"), value: "text" },
          ],
          onChange: function (val) {
            setAttributes({ buttonStyle: val });
          },
        }),
        el(SelectControl, {
          label: __("Größe"),
          value: attributes.size,
          options: [
            { label: __("Klein"), value: "small" },
            { label: __("Mittel"), value: "medium" },
            { label: __("Groß"), value: "large" },
          ],
          onChange: function (val) {
            setAttributes({ size: val });
          },
        }),
        el(TextControl, {
          label: __("Farbe"),
          help: __("HEX-Farbe, z. B. #14422b. Leer = Farbe aus dem platzeo Dashboard."),
          value: attributes.color || "",
          onChange: function (val) {
            setAttributes({ color: val });
          },
        }),
      ),
      el(
        PanelBody,
        { title: __("Formular im Overlay"), initialOpen: false },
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
          help: __("Blendet den Kopfbereich (Logo, Titel, Begrüßungstext) aus."),
          checked: attributes.compact !== false,
          onChange: function (val) {
            setAttributes({ compact: !!val });
          },
        }),
      ),
    );

    var toolbar = el(
      BlockControls,
      null,
      el(AlignmentToolbar, {
        value: alignment,
        onChange: function (val) {
          setAttributes({ alignment: val || "center" });
        },
      }),
    );

    // The real output of the block, rendered by the server: the editor shows
    // the button exactly as the published page does.
    var preview = el(
      Disabled,
      null,
      el(ServerSideRender, {
        block: "platzeo/booking-button",
        attributes: attributes,
      }),
    );

    return el(Fragment, null, sidebar, toolbar, el("div", blockProps, preview));
  }

  registerBlockType("platzeo/booking-button", {
    edit: EditBookingButton,
    save: function () {
      return null;
    },
  });
})();
