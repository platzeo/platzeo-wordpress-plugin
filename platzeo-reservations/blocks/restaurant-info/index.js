(function () {
  var el = wp.element.createElement;
  var registerBlockType = wp.blocks.registerBlockType;
  var useBlockProps = wp.blockEditor.useBlockProps;
  var InspectorControls = wp.blockEditor.InspectorControls;
  var PanelBody = wp.components.PanelBody;
  var SelectControl = wp.components.SelectControl;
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

  function EditRestaurantInfo(props) {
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

    var layout = attributes.layout || "card";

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
          help: __("Die Restaurantdaten gibt es nur für das verbundene Restaurant."),
          onChange: function (val) {
            setAttributes({ restaurant: val });
          },
        }),
        el(ToggleControl, {
          label: __("Name anzeigen"),
          checked: !!attributes.showName,
          onChange: function (val) {
            setAttributes({ showName: val });
          },
        }),
        el(ToggleControl, {
          label: __("Adresse anzeigen"),
          checked: !!attributes.showAddress,
          onChange: function (val) {
            setAttributes({ showAddress: val });
          },
        }),
        el(ToggleControl, {
          label: __("Telefon anzeigen"),
          checked: !!attributes.showPhone,
          onChange: function (val) {
            setAttributes({ showPhone: val });
          },
        }),
        el(ToggleControl, {
          label: __("Öffnungszeiten anzeigen"),
          checked: !!attributes.showHours,
          onChange: function (val) {
            setAttributes({ showHours: val });
          },
        }),
        el(SelectControl, {
          label: __("Layout"),
          value: layout,
          options: [
            { label: __("Karte"), value: "card" },
            { label: __("In einer Zeile"), value: "inline" },
            { label: __("Kompakt"), value: "compact" },
          ],
          onChange: function (val) {
            setAttributes({ layout: val });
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

    // The real output of the block, rendered by the server: name, address,
    // phone and opening hours as stored in platzeo.
    var preview = el(
      Disabled,
      null,
      el(ServerSideRender, {
        block: "platzeo/restaurant-info",
        attributes: attributes,
      }),
    );

    return el(Fragment, null, sidebar, el("div", blockProps, preview));
  }

  registerBlockType("platzeo/restaurant-info", {
    edit: EditRestaurantInfo,
    save: function () {
      return null;
    },
  });
})();
