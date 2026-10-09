# -*- coding: utf-8 -*-
# Builds languages/platzeo-reservations-en_US.po from the .pot (German source
# strings) and the dictionary below. Fails when a source string has no
# English text, so a new string cannot ship untranslated.
#   python make-en-po.py <pot> <out.po>
import io, re, sys

EN = {
    "platzeo Reservations": "platzeo Reservations",
    "https://platzeo.de": "https://platzeo.de",
    "platzeo": "platzeo",
    "Tischreservierung mit platzeo auf Ihrer WordPress-Website: Buchungsformular, Buchungs-Button, freie Termine und Restaurant-Info als Blöcke und Shortcodes.": "Table reservations with platzeo on your WordPress site: booking form, booking button, free times and restaurant info as blocks and shortcodes.",
    "Standard-Restaurant aus den Einstellungen": "Default restaurant from the settings",
    "Wie in den Plugin-Einstellungen": "As in the plugin settings",
    "In den Plugin-Einstellungen für alle Formulare eingeschaltet.": "Switched on for all forms in the plugin settings.",
    "Die Adresse des Restaurants in platzeo hat sich geändert („%1$s“ ist jetzt „%2$s“). Das Standard-Restaurant wurde angepasst. Blöcke und Shortcodes, in denen die alte Adresse fest eingetragen ist, ändern Sie bitte von Hand.": "The address of the restaurant in platzeo has changed (“%1$s” is now “%2$s”). The default restaurant was updated. Please change blocks and shortcodes that name the old address by hand.",
    "Die Verbindung wurde nicht hergestellt: Mit dem in platzeo angemeldeten Konto ist das nicht möglich. Verbinden können Inhaberinnen, Inhaber und die Restaurantleitung.": "Not connected: the account signed in to platzeo cannot do this. Owners and managers of the restaurant can connect.",
    "platzeo ist nicht verbunden": "platzeo is not connected",
    "Verbinden Sie Ihr platzeo Konto in den Plugin-Einstellungen, um diesen Block zu verwenden.": "Connect your platzeo account in the plugin settings to use this block.",
    "Einstellungen öffnen": "Open settings",
    "Einstellungen": "Settings",
    "Restaurant": "Restaurant",
    "Die freien Termine gibt es nur für das verbundene Restaurant.": "Free times are available for the connected restaurant only.",
    "Angezeigte Termine": "Number of times shown",
    "Datum anzeigen": "Show date",
    "Größte Gästezahl anzeigen": "Show largest party size",
    "Ein Klick auf einen Termin": "A click on a time",
    "springt zum Buchungsformular auf dieser Seite": "jumps to the booking form on this page",
    "öffnet das Formular im Overlay": "opens the form in an overlay",
    "öffnet die platzeo Buchungsseite": "opens the platzeo booking page",
    "Theme": "Theme",
    "Hell": "Light",
    "Dunkel": "Dark",
    "Tisch reservieren": "Reserve a table",
    "Button-Beschriftung": "Button label",
    "Stil": "Style",
    "Ausgefüllt": "Filled",
    "Umrandet": "Outlined",
    "Nur Text": "Text only",
    "Größe": "Size",
    "Klein": "Small",
    "Mittel": "Medium",
    "Groß": "Large",
    "Farbe": "Colour",
    "HEX-Farbe, z. B. #14422b. Leer = Farbe aus dem platzeo Dashboard.": "Hex colour, e.g. #14422b. Empty = colour from the platzeo dashboard.",
    "Formular im Overlay": "Form in the overlay",
    "Wie im platzeo Dashboard": "As in the platzeo dashboard",
    "Automatisch (wie das Gerät des Gastes)": "Automatic (follows the guest's device)",
    "Sprache": "Language",
    "Kompaktmodus": "Compact mode",
    "Blendet den Kopfbereich (Logo, Titel, Begrüßungstext) aus.": "Hides the header (logo, title, welcome text).",
    "Darstellung": "Display",
    "iFrame (wie die platzeo Buchungsseite)": "iFrame (like the platzeo booking page)",
    "Nativ (direkt in der Seite, ohne iFrame)": "Native (in the page itself, no iFrame)",
    "Aktivitäten und Veranstaltungen gibt es nur im iFrame. Solange sie gewählt sind, wird das Formular als iFrame eingebunden.": "Activities and events exist in the iFrame only. While they are selected, the form is embedded as an iFrame.",
    "Lädt die Buchungsseite Ihres Restaurants in einem automatisch mitwachsenden iFrame. Design-Einstellungen aus dem platzeo Dashboard werden 1:1 übernommen.": "Loads your restaurant's booking page in an iFrame that grows with its content. Design settings from the platzeo dashboard apply exactly.",
    "Rendert das Formular direkt im Seiten-HTML, in der Schrift Ihrer Website. Farben, Texte und Felder kommen aus dem Dashboard; eigenes CSS und die Dashboard-Schrift nicht.": "Renders the form in the page's own HTML, in your website's font. Colours, texts and fields come from the dashboard; custom CSS and the dashboard font do not.",
    "Zusätzlich anzeigen": "Also show",
    "Nur die Tischreservierung": "Table reservation only",
    "Aktivitäten": "Activities",
    "Veranstaltungen": "Events",
    "Aktivitäten und Veranstaltungen": "Activities and events",
    "Zeigt unter dem Formular die buchbaren Aktivitäten und die Veranstaltungen Ihres Restaurants.": "Shows your restaurant's bookable activities and events below the form.",
    "Ohne Karte (seamless)": "No card (seamless)",
    "Kein Hintergrund und keine Karte um das Formular – fügt sich direkt in Ihr Theme ein.": "No background and no card around the form – it blends into your theme.",
    "Primärfarbe": "Primary colour",
    "Mindesthöhe (px)": "Minimum height (px)",
    "Anfangshöhe des iFrames, bis die Buchungsseite ihre tatsächliche Höhe meldet.": "Initial height of the iFrame until the booking page reports its real height.",
    "platzeo Buchungsformular": "platzeo booking form",
    "nativ": "native",
    "iFrame": "iFrame",
    "Das Formular erscheint auf der veröffentlichten Seite.": "The form appears on the published page.",
    "Die Restaurantdaten gibt es nur für das verbundene Restaurant.": "Restaurant data is available for the connected restaurant only.",
    "Name anzeigen": "Show name",
    "Adresse anzeigen": "Show address",
    "Telefon anzeigen": "Show phone",
    "Öffnungszeiten anzeigen": "Show opening hours",
    "Layout": "Layout",
    "Karte": "Card",
    "In einer Zeile": "In one line",
    "Kompakt": "Compact",
    "API-Fehler %1$d: %2$s": "API error %1$d: %2$s",
    "Ungültiger API-Schlüssel (HTTP %d).": "Invalid API key (HTTP %d).",
    "Zugriff verweigert.": "Access denied.",
    "Die Verbindung wurde nicht hergestellt: Der Zugriff wurde in platzeo abgelehnt.": "Not connected: access was declined in platzeo.",
    "Die Verbindung zu platzeo ist fehlgeschlagen (%s). Bitte versuchen Sie es erneut.": "Connecting to platzeo failed (%s). Please try again.",
    "Kein Autorisierungscode erhalten. Bitte verbinden Sie erneut.": "No authorisation code received. Please connect again.",
    "Die Anfrage ist abgelaufen. Bitte verbinden Sie erneut.": "The request has expired. Please connect again.",
    "Die Antwort passt nicht zur gestarteten Anfrage. Bitte verbinden Sie erneut.": "The answer does not match the request that was started. Please connect again.",
    "platzeo ist nicht erreichbar (%s). Bitte versuchen Sie es später erneut.": "platzeo cannot be reached (%s). Please try again later.",
    "platzeo hat die Verbindung nicht bestätigt (HTTP %d). Bitte verbinden Sie erneut.": "platzeo did not confirm the connection (HTTP %d). Please connect again.",
    "Verbunden. Dieses Fenster kann geschlossen werden.": "Connected. You can close this window.",
    "Zurück zu den Einstellungen": "Back to the settings",
    "Kein Refresh-Token vorhanden.": "No refresh token stored.",
    "Die Verbindung zu platzeo wird gerade erneuert. Bitte versuchen Sie es in Kürze erneut.": "The connection to platzeo is being renewed. Please try again in a moment.",
    "Die Verbindung zu platzeo wurde beendet. Bitte verbinden Sie erneut.": "The connection to platzeo has ended. Please connect again.",
    "Token-Erneuerung fehlgeschlagen (HTTP %d).": "Renewing the token failed (HTTP %d).",
    "Reservierung bei %s": "Reservation at %s",
    "Reservierung": "Reservation",
    "Zur Online-Reservierung": "Reserve online",
    "Schließen": "Close",
    "Verbindung": "Connection",
    "Standardeinstellungen": "Defaults",
    "Standard-Restaurant": "Default restaurant",
    "Kompakt-Modus": "Compact mode",
    "Minimale Höhe (px)": "Minimum height (px)",
    "Ein unbekannter Fehler ist aufgetreten.": "An unknown error occurred.",
    "Netzwerkfehler. Bitte versuchen Sie es erneut.": "Network error. Please try again.",
    "Die Adresse für die Anmeldung bei platzeo konnte nicht abgerufen werden.": "The address for signing in to platzeo could not be fetched.",
    "Das Anmeldefenster wurde blockiert. Bitte erlauben Sie Pop-ups für diese Seite und versuchen Sie es erneut.": "The sign-in window was blocked. Please allow pop-ups for this page and try again.",
    "Bitte geben Sie einen API-Schlüssel ein.": "Please enter an API key.",
    "Möchten Sie die Verbindung zu platzeo wirklich trennen?": "Do you really want to disconnect from platzeo?",
    "Verbindung wird hergestellt …": "Connecting …",
    "Die Verbindung wurde in platzeo beendet (dort getrennt, Passwort geändert oder lange nicht genutzt). Buchungsformular und Buchungs-Button funktionieren weiter; Verfügbarkeit und Restaurant-Info werden erst nach einer neuen Verbindung wieder angezeigt.": "The connection was ended in platzeo (disconnected there, password changed, or unused for a long time). The booking form and the booking button keep working; availability and restaurant info show again once you reconnect.",
    "Einstellungen speichern": "Save settings",
    "Status": "Status",
    "Verbunden": "Connected",
    "platzeo Login": "platzeo login",
    "API-Schlüssel": "API key",
    "platzeo antwortet gerade nicht wie erwartet: %s": "platzeo is not answering as expected right now: %s",
    "Eine Verbindung gilt für genau ein Restaurant. Für ein anderes Restaurant trennen Sie die Verbindung und verbinden erneut.": "A connection is for exactly one restaurant. For another restaurant, disconnect and connect again.",
    "Tarif": "Plan",
    "Trennen": "Disconnect",
    "Mit platzeo verbinden": "Connect with platzeo",
    "Öffnet die Anmeldung bei platzeo in einem neuen Fenster. Verbinden können Inhaberinnen, Inhaber und die Restaurantleitung.": "Opens the platzeo sign-in in a new window. Owners and managers of the restaurant can connect.",
    "Verbinden": "Connect",
    "Alternativ: ein API-Schlüssel aus dem platzeo Dashboard (Einstellungen → API-Schlüssel).": "Alternatively: an API key from the platzeo dashboard (Settings → API keys).",
    "- Bitte wählen -": "- Please select -",
    "Standard für alle Blöcke und Shortcodes ohne eigene Angabe.": "Default for every block and shortcode that does not set its own.",
    "Kopfbereich (Logo, Titel, Begrüßungstext) ausblenden": "Hide the header (logo, title, welcome text)",
    "Hex-Farbcode, z. B. #14422b. Leer = Farbe aus dem platzeo Dashboard.": "Hex colour, e.g. #14422b. Empty = colour from the platzeo dashboard.",
    "Anfangshöhe des iFrames in Pixeln, bis die Buchungsseite ihre tatsächliche Höhe meldet.": "Initial height of the iFrame in pixels until the booking page reports its real height.",
    "Erfolgreich verbunden.": "Connected.",
    "Verbindung getrennt.": "Disconnected.",
    "platzeo: Es ist kein Restaurant gewählt. Bitte wählen Sie in den %s ein Standard-Restaurant oder geben Sie das Attribut „restaurant“ an. (Dieser Hinweis ist nur für angemeldete Redakteure sichtbar.)": "platzeo: no restaurant is selected. Please choose a default restaurant in the %s or set the attribute “restaurant”. (Only signed-in editors see this note.)",
    "platzeo ist nicht verbunden. Bitte verbinden Sie Ihr Konto in den %s. (Dieser Hinweis ist nur für angemeldete Redakteure sichtbar.)": "platzeo is not connected. Please connect your account in the %s. (Only signed-in editors see this note.)",
    "platzeo Verfügbarkeit: Die freien Termine konnten nicht geladen werden (%s). Hinweis: Eine Verbindung gilt für genau ein Restaurant. (Nur für angemeldete Redakteure sichtbar.)": "platzeo availability: the free times could not be loaded (%s). Note: a connection is for exactly one restaurant. (Only signed-in editors see this.)",
    "In den nächsten Tagen ist online kein Termin frei.": "No time is free online in the next few days.",
    "Nächste freie Termine": "Next free times",
    "Heute": "Today",
    "Morgen": "Tomorrow",
    "bis %d Gast": "up to %d guest",
    "bis %d Gäste": "up to %d guests",
    "platzeo Restaurant-Info: Die Daten konnten nicht geladen werden (%s). Hinweis: Eine Verbindung gilt für genau ein Restaurant. (Nur für angemeldete Redakteure sichtbar.)": "platzeo restaurant info: the data could not be loaded (%s). Note: a connection is for exactly one restaurant. (Only signed-in editors see this.)",
    "Montag": "Monday",
    "Dienstag": "Tuesday",
    "Mittwoch": "Wednesday",
    "Donnerstag": "Thursday",
    "Freitag": "Friday",
    "Samstag": "Saturday",
    "Sonntag": "Sunday",
    "Öffnungszeiten": "Opening hours",
    "Geschlossen": "Closed",
    "platzeo Verfügbarkeit": "platzeo availability",
    "Zeigt die nächsten freien Termine Ihres Restaurants.": "Shows your restaurant's next free times.",
    "platzeo Buchungs-Button": "platzeo booking button",
    "Ein Button, der das Reservierungsformular in einem Overlay öffnet.": "A button that opens the reservation form in an overlay.",
    "Bettet das Reservierungsformular Ihres Restaurants ein.": "Embeds your restaurant's reservation form.",
    "platzeo Restaurant-Info": "platzeo restaurant info",
    "Zeigt Name, Adresse, Öffnungszeiten und Telefonnummer Ihres Restaurants.": "Shows your restaurant's name, address, opening hours and phone number.",
}


def unq(s):
    return s.replace('\\"', '"').replace('\\\\', '\\')


def q(s):
    return s.replace('\\', '\\\\').replace('"', '\\"')


pot, out = sys.argv[1], sys.argv[2]
src = io.open(pot, encoding='utf-8').read()
header, _, body = src.partition('\n\n')
header = header.replace('"Language-Team: LANGUAGE <LL@li.org>\\n"', '"Language-Team: English\\n"\n"Language: en_US\\n"\n"Plural-Forms: nplurals=2; plural=(n != 1);\\n"')
header = header.replace('"Last-Translator: FULL NAME <EMAIL@ADDRESS>\\n"', '"Last-Translator: platzeo\\n"').replace('"PO-Revision-Date: YEAR-MO-DA HO:MI+ZONE\\n"', '"PO-Revision-Date: 2026-10-08 12:00+0000\\n"')
missing = []
blocks = []
for block in body.strip().split('\n\n'):
    m = re.search(r'(?m)^msgid "(.*)"$', block)
    mp = re.search(r'(?m)^msgid_plural "(.*)"$', block)
    if not m:
        continue
    de = unq(m.group(1))
    if de not in EN:
        missing.append(de)
        continue
    if mp:
        de_pl = unq(mp.group(1))
        if de_pl not in EN:
            missing.append(de_pl)
            continue
        block = re.sub(r'(?m)^msgstr\[0\] ""$', lambda _: 'msgstr[0] "%s"' % q(EN[de]), block)
        block = re.sub(r'(?m)^msgstr\[1\] ""$', lambda _: 'msgstr[1] "%s"' % q(EN[de_pl]), block)
    else:
        block = re.sub(r'(?m)^msgstr ""$', lambda _: 'msgstr "%s"' % q(EN[de]), block)
    blocks.append(block)
if missing:
    sys.stderr.write('No English text for:\n  ' + '\n  '.join(missing) + '\n')
    sys.exit(1)
io.open(out, 'w', encoding='utf-8', newline='\n').write(header + '\n\n' + '\n\n'.join(blocks) + '\n')
print(len(blocks), 'entries')
