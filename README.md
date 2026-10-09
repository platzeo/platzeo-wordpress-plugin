# Platzeo Reservierungen: WordPress plugin

Booking forms, free times and restaurant information from Platzeo for a
WordPress site, as shortcodes and blocks.

- `platzeo-reservations/`: the plugin source. German is the source language;
  the English translation is in `languages/`.
- `platzeo-reservations.zip`: the released build. The same file is served
  from the web app as `web/public/platzeo-reservations.zip`.
- `build-zip.ps1`: builds the zip and checks that the plugin header, the
  version constant, `readme.txt`, the four blocks and the translations agree
  on the version. Run it from a checkout that has the `web` repository next
  to it, and it writes both copies:

  ```powershell
  powershell -ExecutionPolicy Bypass -File build-zip.ps1
  ```

- `tools/build-i18n.sh`: regenerates the translation files after a string
  changed.

## Releasing a version

1. Change the version in the plugin header, `PLATZEO_VERSION`, `readme.txt`
   (stable tag and a changelog entry), the four `block.json` and the four
   `index.asset.php`.
2. Run `tools/build-i18n.sh` if a string changed, then `build-zip.ps1`.
3. Commit the source and the zip here, and the copy of the zip and
   `app/wordpress-plugin/page.tsx` in the `web` repository.

CI checks the PHP syntax and that the committed zip holds exactly the files
of the source folder.
