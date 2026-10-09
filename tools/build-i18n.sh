#!/usr/bin/env bash
# Regenerates the plugin's translation files after a string changed:
#   platzeo-reservations/includes/block-strings.php   (from the block editor scripts)
#   platzeo-reservations/languages/platzeo-reservations.pot
#   platzeo-reservations/languages/platzeo-reservations-en_US.po / .mo / .l10n.php
#
# German is the source language; the English texts live in make-en-po.py,
# which refuses to build while a source string has no English text.
#
# Needs python and the local WordPress containers of web/dev/docker-compose.yml
# (profile wp): wp-cli extracts the strings and compiles the .mo file.
#
#   bash wordpress-plugin/tools/build-i18n.sh
#   powershell -ExecutionPolicy Bypass -File wordpress-plugin/build-zip.ps1
set -euo pipefail
export PYTHONIOENCODING=utf-8
HERE="$(cd "$(dirname "$0")" && pwd)"
PLUGIN="$HERE/../platzeo-reservations"
WPCLI=${WPCLI_CONTAINER:-platzeo-local-wp-cli}
IN_CONTAINER='cd wp-content/plugins/platzeo-reservations'

python "$HERE/gen-block-strings.py" "$PLUGIN"
mkdir -p "$PLUGIN/languages"
MSYS_NO_PATHCONV=1 docker exec "$WPCLI" sh -c "$IN_CONTAINER && wp i18n make-pot . languages/platzeo-reservations.pot --domain=platzeo-reservations --exclude=languages 2>&1 | tail -1"
# A fixed creation date keeps the zip from changing when no string changed.
sed -i 's/^"POT-Creation-Date: .*$/"POT-Creation-Date: 2026-10-08T12:00:00+00:00\n"/' "$PLUGIN/languages/platzeo-reservations.pot"
python "$HERE/make-en-po.py" "$PLUGIN/languages/platzeo-reservations.pot" "$PLUGIN/languages/platzeo-reservations-en_US.po"
MSYS_NO_PATHCONV=1 docker exec "$WPCLI" sh -c "$IN_CONTAINER && wp i18n make-mo languages 2>&1 | tail -1 && wp i18n make-php languages 2>&1 | tail -1"
ls -la "$PLUGIN/languages"
