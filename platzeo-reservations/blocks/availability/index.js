(function () {
  var el = wp.element.createElement;
  var registerBlockType = wp.blocks.registerBlockType;
  var useBlockProps = wp.blockEditor.useBlockProps;
  var InspectorControls = wp.blockEditor.InspectorControls;
  var PanelBody = wp.components.PanelBody;
  var SelectControl = wp.components.SelectControl;
  var RangeControl = wp.components.RangeControl;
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

  // The theme chosen on the plugin's settings page applies to every block
  // that makes no choice of its own.
  var siteDefaults = data.defaults || {};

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

  function EditAvailability(props) {
    var attributes = props.attributes;
    var setAttributes = props.setAttributes;
    var blockProps = useBlockProps();

    if (!data.connected) {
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

    var count = attributes.count || 3;
    var showDate = attributes.showDate !== false;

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
          help: __("Die freien Termine gibt es nur für das verbundene Restaurant."),
          onChange: function (val) {
            setAttributes({ restaurant: val });
          },
        }),
        el(RangeControl, {
          label: __("Angezeigte Termine"),
          value: count,
          min: 1,
          max: 10,
          onChange: function (val) {
            setAttributes({ count: val });
          },
        }),
        el(ToggleControl, {
          label: __("Datum anzeigen"),
          checked: showDate,
          onChange: function (val) {
            setAttributes({ showDate: val });
          },
        }),
        el(ToggleControl, {
          label: __("Größte Gästezahl anzeigen"),
          checked: !!attributes.showGuestCount,
          onChange: function (val) {
            setAttributes({ showGuestCount: val });
          },
        }),
        el(SelectControl, {
          label: __("Ein Klick auf einen Termin"),
          value: attributes.linkTo,
          options: [
            { label: __("springt zum Buchungsformular auf dieser Seite"), value: "form" },
            { label: __("öffnet das Formular im Overlay"), value: "modal" },
            { label: __("öffnet die platzeo Buchungsseite"), value: "page" },
          ],
          onChange: function (val) {
            setAttributes({ linkTo: val });
          },
        }),
        el(SelectControl, {
          label: __("Theme"),
          value: attributes.theme || "",
          // Without a theme in the plugin settings the card is light.
          options: siteDefaults.theme
            ? [
                { label: __("Wie in den Plugin-Einstellungen"), value: "" },
                { label: __("Hell"), value: "light" },
                { label: __("Dunkel"), value: "dark" },
              ]
            : [
                { label: __("Hell"), value: "" },
                { label: __("Dunkel"), value: "dark" },
              ],
          onChange: function (val) {
            setAttributes({ theme: val });
          },
        }),
      ),
    );

    // The real output of the block, rendered by the server: the editor shows
    // the same free times as the published page.
    var preview = el(
      Disabled,
      null,
      el(ServerSideRender, {
        block: "platzeo/availability",
        attributes: attributes,
      }),
    );

    return el(Fragment, null, sidebar, el("div", blockProps, preview));
  }

  registerBlockType("platzeo/availability", {
    edit: EditAvailability,
    save: function () {
      return null;
    },
  });
})();
