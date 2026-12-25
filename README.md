# platzeo Reservations: WordPress plugin

Puts a restaurant's Platzeo booking form, free times and restaurant details
on its own WordPress site, as Gutenberg blocks or shortcodes. Guests book on
the restaurant's site; the booking lands in the restaurant's Platzeo admin.

- Current version: 1.3.3 (no git tags; the version lives in the files listed
  under "Releasing a version")
- Requires WordPress 6.3+ and PHP 8.0+, tested up to WordPress 7.1
- License: GPL-2.0-or-later
- Restaurants download it from https://www.platzeo.de/wordpress-plugin

Part of Platzeo. The overview of all repositories is in
[platzeo-infra](https://github.com/platzeo/platzeo-infra).

## What it offers

| Block | Shortcode | What it shows | Needs a connection |
|---|---|---|---|
| Buchungsformular | `[platzeo]` | the full booking form | no |
| Buchungs-Button | `[platzeo_button]` | a button that opens the form in an overlay | no |
| Verfügbarkeit | `[platzeo_availability]` | the next free times, clickable | yes |
| Restaurant-Info | `[platzeo_info]` | name, address, phone, opening hours | yes |

Common shortcode attributes (defaults come from the settings page):

```text
[platzeo restaurant="slug" mode="iframe|native" theme="..." lang="de|en"
         compact="1" seamless="0" primary="#14422b" height="600" sections=""]
[platzeo_button label="Tisch reservieren" style="filled" size="medium"
                color="..." alignment="center"]
[platzeo_availability count="3" show_date="1" show_guest_count="0" link_to="form"]
[platzeo_info show_name="1" show_address="1" show_phone="1" show_hours="1"
              show_cuisine="0" layout="card"]
```

The booking form has two modes. `iframe` (default) loads
`https://<platform>/<slug>/embed` in an iframe that sizes itself to its
content (`js/platzeo-embed.js`). `native` renders the form in the page
(`js/platzeo-booking.js`). Sections such as activities and events always use
the iframe.

## Connecting a restaurant

Settings → platzeo Reservations. Two ways:

- **platzeo login**: OAuth against `oauth.platzeo.de`. A window opens, the
  owner or manager signs in, picks the restaurant and allows read access.
- **API key** from the restaurant admin.

A connection covers exactly one restaurant and only reads restaurant data
and free times; it can't read or change bookings. The booking form and
button work without a connection because they use the public booking page.
If the connection is ended in Platzeo, the settings page says so and the
form keeps working.

The API base defaults to `https://platzeo.de`; the option or filter
`platzeo_api_base` changes it (useful against a local or staging app).

## Layout

```text
platzeo-reservations/          the plugin (this folder is what the zip holds)
  platzeo-reservations.php     header, PLATZEO_VERSION, bootstrapping
  includes/                    api (with retries), auth, cache, embed, modal,
                               settings, shortcodes
  blocks/<name>/               block.json, index.js, index.asset.php, editor.css
  js/, css/                    front end and editor assets
  languages/                   German is the source language; en_US .po/.mo/.pot
  readme.txt                   the wordpress.org-style readme (German)
  uninstall.php                removes the plugin's options and cached data
platzeo-reservations.zip       the released build, committed
build-zip.ps1                  checks versions and builds the zip
tools/                         build-i18n.sh, gen-block-strings.py, make-en-po.py
```

## Developing

Copy or symlink `platzeo-reservations/` into a WordPress install's
`wp-content/plugins/`, activate it, and set `platzeo_api_base` to your local
web app if you don't want to talk to production.

After changing a translatable string:

```sh
tools/build-i18n.sh   # regenerates .pot, .po, .mo and .l10n.php
```

`tools/gen-block-strings.py` pulls the strings out of the block scripts and
`tools/make-en-po.py` fills the English translation; `build-i18n.sh` calls
them.

## Releasing a version

1. Change the version in the plugin header, `PLATZEO_VERSION`, `readme.txt`
   (stable tag and a changelog entry), the four `block.json` and the four
   `index.asset.php`.
2. Run `tools/build-i18n.sh` if a string changed, then build:

   ```powershell
   powershell -ExecutionPolicy Bypass -File build-zip.ps1
   ```

   or push the branch and take the zip from the artifact of the CI run.
   It refuses to build when the versions disagree or a translation file is
   missing. With the web repository checked out next to this one
   (`../web`), it writes the zip here and to `web/public/platzeo-reservations.zip`
   and checks that both are identical.
3. Commit the source and the zip here. In platzeo-web, commit the copy of the
   zip and update `app/wordpress-plugin/page.tsx` (version and changelog on
   the download page), then deploy the web app.

## CI

`.github/workflows/ci.yml` runs on every push and pull request:

- `php -l` on every PHP file and a JSON check of every JSON file
- unpacks the committed zip and compares it file by file with the source
  folder, so a stale zip fails
- runs `build-zip.ps1`, also when the committed zip is stale, and keeps the
  zip as a build artifact for 30 days

## Licence

[GPL-2.0 or later](LICENSE), as WordPress itself.
