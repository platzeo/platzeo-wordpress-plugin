=== platzeo Reservations ===
Contributors: platzeo
Tags: restaurant, reservation, booking, table, gastronomy
Requires at least: 6.3
Tested up to: 7.1
Requires PHP: 8.0
Stable tag: 1.3.3
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Tischreservierung mit platzeo direkt auf Ihrer WordPress-Website: als Gutenberg-Block oder Shortcode.

== Description ==

**platzeo Reservations** bindet die Online-Reservierung Ihres Restaurants von [platzeo.de](https://platzeo.de) in Ihre WordPress-Website ein. Gäste reservieren auf Ihrer Seite, die Reservierung landet in Ihrem platzeo Dashboard.

Die Oberfläche des Plugins ist auf Deutsch und Englisch verfügbar (Englisch für alle nicht deutschen WordPress-Sprachen).

= 4 Gutenberg-Blöcke =

* **Buchungsformular** - das komplette Reservierungsformular in der Seite (iFrame oder nativ, siehe unten)
* **Buchungs-Button** - ein Button, der das Formular in einem Overlay öffnet
* **Verfügbarkeit** - die nächsten freien Termine zum Anklicken
* **Restaurant-Info** - Name, Adresse, Telefonnummer und Öffnungszeiten aus Ihrem platzeo Dashboard

Im Editor zeigen Button, Verfügbarkeit und Restaurant-Info die echte Ausgabe mit den Daten Ihres Restaurants.

= Verbindung =

Unter Einstellungen → platzeo Reservations verbinden Sie die Website mit Ihrem platzeo Konto: über den platzeo Login (ein Fenster öffnet sich, Sie melden sich an und erlauben den Zugriff) oder mit einem API-Schlüssel aus dem Dashboard.

* Eine Verbindung gilt für **genau ein Restaurant**. Haben Sie mehrere, wählen Sie beim platzeo Login aus, für welches. Für ein anderes Restaurant trennen Sie die Verbindung und verbinden erneut.
* Verbinden können Inhaberinnen, Inhaber und die Restaurantleitung.
* Das Plugin fragt nur Lesezugriff auf Restaurantdaten und freie Zeiten an. Reservierungen kann es mit dieser Verbindung weder lesen noch ändern.
* Das **Buchungsformular und der Buchungs-Button brauchen die Verbindung nicht**; sie nutzen die öffentliche Buchungsseite Ihres Restaurants. Verfügbarkeit und Restaurant-Info lesen Daten über die Verbindung und funktionieren nur für das verbundene Restaurant.
* Wird die Verbindung in platzeo beendet (im Dashboard unter Einstellungen → Anwendungen, Seite „Verbundene Anwendungen“, getrennt, Passwort geändert, zwölf Monate nicht genutzt), zeigt die Einstellungsseite das an. Buchungsformular und Buchungs-Button funktionieren weiter.

= Zwei Darstellungsarten für das Buchungsformular =

Der Block und der Shortcode `[platzeo]` haben ein Attribut `mode`:

* `mode="iframe"` (Standard) - lädt die Buchungsseite Ihres Restaurants in einem iFrame, dessen Höhe sich automatisch dem Inhalt anpasst. Alles aus dem platzeo Dashboard gilt 1:1: Farben, Schrift, Eckenradius, Button-Stil, Kopfbereich, eigenes CSS, Texte, Formularfelder, Aktivitäten und Veranstaltungen.
* `mode="native"` - baut das Formular ohne iFrame direkt im HTML Ihrer Seite auf. Übernommen werden Farben, Theme-Modus, Eckenradius, Button-Stil, Kopfbereich (Logo, Titel, Begrüßungstext, Adresse, Bild), Schritt-Beschriftungen, Personen- und Uhrzeit-Auswahl, eigene Felder, Anlass, AGB- und Newsletter-Haken, Hinweis bei Anfragen, Bestätigungstexte, Impressum- und Datenschutz-Link.

Was der native Modus bewusst **nicht** kann:

* **Eigenes CSS aus dem Dashboard** wird nicht angewendet. Es ist für das HTML der platzeo Buchungsseite geschrieben und passt nicht auf das native Formular. Gestalten Sie das native Formular bei Bedarf mit dem CSS Ihres Themes (Klassen `.platzeo-widget .pz-…`).
* **Die Schrift aus dem Dashboard** wird nicht nachgeladen. Das Formular nutzt die Schrift Ihrer Website (bzw. die Dashboard-Schrift, wenn Ihre Website sie ohnehin einbindet). So lädt der Browser Ihrer Gäste keine Schrift von Dritten. platzeo stellt die Schriften der Buchungsseite auch nicht unter einer festen Adresse für andere Websites bereit.
* **Aktivitäten und Veranstaltungen** gibt es nur im iFrame. Wenn Sie `sections` setzen, wird das Formular immer als iFrame eingebunden, auch bei `mode="native"`.
* Eingaben über ein Neuladen der Seite hinweg merken und die Schritte über die Zurück-Taste des Browsers steuern: nur im iFrame. Das native Formular beginnt nach einem Neuladen wieder bei Schritt 1, und die Zurück-Taste verlässt die Seite.

Im Zweifel nehmen Sie den iFrame: Er ist immer identisch mit Ihrer platzeo Buchungsseite.

= Shortcodes =

Alle Blöcke gibt es auch als Shortcodes, zum Beispiel für den Classic Editor oder ein Text-Widget in der Seitenleiste:

* `[platzeo]` - Buchungsformular
* `[platzeo_button]` - Buchungs-Button (Overlay)
* `[platzeo_availability]` - Verfügbarkeit
* `[platzeo_info]` - Restaurant-Info

= Attribute von [platzeo] / Block „Buchungsformular" =

* `restaurant` - Slug des Restaurants (Standard: Restaurant aus den Plugin-Einstellungen)
* `mode` - `iframe` (Standard) oder `native`
* `theme` - `light`, `dark` oder `auto`. Ohne Angabe gilt der Theme-Modus aus dem Dashboard.
* `lang` - `de` oder `en`. Ohne Angabe gilt die Buchungssprache aus dem Dashboard.
* `compact` - `1` blendet den Kopfbereich (Logo, Titel, Begrüßungstext) aus
* `seamless` - `1` entfernt Hintergrund und Karte um das Formular. Ein Formular ohne Karte folgt nie dem Gerät des Gastes: `auto` bedeutet dann hell. Im iFrame richtet sich ein Formular ohne festes `theme` nach dem Hintergrund Ihrer Seite (helle Schrift auf dunklem Grund und umgekehrt); lässt sich der Hintergrund nicht bestimmen, etwa bei einem Bild, behält es seinen eigenen.
* `primary` - Primärfarbe als Hex, z. B. `#e63946`. Ohne Angabe gilt die Farbe aus dem Dashboard.
* `height` - Anfangshöhe des iFrames in Pixeln (nur iFrame; danach passt sich die Höhe automatisch an)
* `sections` - `activities`, `events` oder `all`: zeigt unter dem Formular die buchbaren Aktivitäten und/oder die Veranstaltungen (immer als iFrame)

Beispiele:

`[platzeo]`
`[platzeo restaurant="mein-restaurant" theme="dark" lang="en"]`
`[platzeo mode="native" compact="1" seamless="1"]`
`[platzeo sections="all"]`

= Attribute von [platzeo_button] =

* `restaurant`, `label`, `style` (`filled`, `outlined`, `text`), `size` (`small`, `medium`, `large`), `alignment` (`left`, `center`, `right`)
* `color` - Farbe des Buttons als Hex. Ohne Angabe: die Primärfarbe aus den Plugin-Einstellungen, sonst die Farbe Ihres Restaurants aus dem Dashboard.
* `theme`, `lang` - werden an das Formular im Overlay weitergegeben (ohne Angabe: wie im Dashboard)
* `compact` - Standard `1` (kein Kopfbereich im Overlay); `0` zeigt den Kopfbereich

Das Overlay verwendet immer den iFrame.

= Attribute von [platzeo_availability] =

* `restaurant` - nur das verbundene Restaurant liefert Termine
* `count` - Anzahl der Termine, 1 bis 10 (Standard 3)
* `show_date` - `0` blendet das Datum aus
* `show_guest_count` - `1` zeigt die größte Gästezahl, die zu dieser Zeit online gebucht werden kann
* `link_to` - `form` (springt zum ersten Buchungsformular auf derselben Seite; steht dort keines, öffnet sich das Overlay), `modal` (öffnet das Overlay) oder `page` (öffnet die platzeo Buchungsseite)
* `theme` - `dark` für dunkle Seiten

Die Termine werden fünf Minuten zwischengespeichert. Ein Klick auf einen Termin öffnet das Formular mit diesem Tag, dieser Uhrzeit und der Personenzahl, für die der Termin angezeigt wurde (zwei). Ist der Termin inzwischen vergeben, ist nur der Tag gewählt, oder nichts, wenn der ganze Tag ausgebucht ist. Das gilt für das Overlay und für ein Formular auf derselben Seite, nativ und als iFrame (ein iFrame lädt dafür neu). Kann platzeo die Termine gerade nicht liefern, steht an ihrer Stelle ein Link „Tisch reservieren“.

= Attribute von [platzeo_info] =

* `restaurant` - nur das verbundene Restaurant liefert Daten
* `show_name`, `show_address`, `show_phone`, `show_hours` - `0` blendet den Teil aus
* `layout` - `card`, `inline` oder `compact`
* `theme` - `dark` für dunkle Seiten (helle Schrift; bei `card` mit dunkler Karte)

Die Daten werden eine Stunde zwischengespeichert. Ist platzeo nicht erreichbar, zeigt die Karte bis zu eine Woche lang den zuletzt geladenen Stand. Geschlossene Tage stehen in der Sprache der Website da („Geschlossen“ auf einer deutschen, „Closed“ auf jeder anderen). Eine Küchenart lässt sich in platzeo nicht hinterlegen; die Karte zeigt keine.

= JavaScript-Ereignisse =

Beide Formular-Modi lösen auf `document` die Ereignisse `platzeo:step-changed` (`detail.step`: `datetime`, `guest`, `confirm`, `done`) und `platzeo:booking-confirmed` aus. `detail.id` ist die ID des Formulars. `detail.status` von `platzeo:booking-confirmed` sagt, was aus der Buchung wurde: `confirmed` (bestätigt), `pending` (Anfrage, das Restaurant bestätigt noch) oder `unverified` (der Gast muss erst seine E-Mail-Adresse bestätigen). Im nativen Modus enthält das Ereignis zusätzlich `detail.booking` mit Datum, Uhrzeit und Personenzahl; persönliche Daten des Gastes stehen nicht im Ereignis.

= Für Entwickler =

* Filter `platzeo_api_base` (oder Option `platzeo_api_base`): Adresse der platzeo Plattform, Standard `https://platzeo.de`
* Filter `platzeo_oauth_base`: Adresse der Anmelde-Endpunkte. Standard `https://oauth.platzeo.de`; bei einer anderen Plattform-Adresse `<Adresse>/api/oauth`.

== Installation ==

1. Laden Sie die ZIP-Datei unter Plugins → Plugin hinzufügen → Plugin hochladen hoch und aktivieren Sie das Plugin.
2. Öffnen Sie Einstellungen → platzeo Reservations.
3. Klicken Sie auf „Mit platzeo verbinden“, melden Sie sich an und erlauben Sie den Zugriff. Alternativ geben Sie einen API-Schlüssel ein.
4. Prüfen Sie das Standard-Restaurant. Theme, Sprache und Farbe lassen Sie leer, wenn die Einstellungen aus dem platzeo Dashboard gelten sollen.
5. Fügen Sie die Blöcke im Editor ein oder nutzen Sie die Shortcodes.

== Frequently Asked Questions ==

= Brauche ich einen platzeo Account? =

Ja. Registrieren Sie Ihr Restaurant auf [platzeo.de](https://platzeo.de).

= Wo finde ich meinen API-Schlüssel? =

Im platzeo Dashboard unter Einstellungen → API-Schlüssel. Der Schlüssel beginnt mit `plz_live_`.

= iFrame oder nativ - was soll ich nehmen? =

Den iFrame (Standard). Er zeigt immer exakt Ihre platzeo Buchungsseite, mit eigenem CSS, Schrift, Aktivitäten und Veranstaltungen. Der native Modus ist für Websites gedacht, die keinen iFrame einbinden möchten; seine Grenzen stehen oben unter „Zwei Darstellungsarten“.

= Kann ich mehrere Restaurants auf einer Seite anzeigen? =

Das Buchungsformular und den Buchungs-Button ja: Geben Sie je Block oder Shortcode das Attribut `restaurant` an. Verfügbarkeit und Restaurant-Info gibt es nur für das eine Restaurant, mit dem die Website verbunden ist.

= Funktioniert das Plugin mit dem Classic Editor und in Seitenleisten? =

Ja. Nutzen Sie die Shortcodes, auch in einem Text-Widget. Das Formular passt sich schmalen Spalten an.

= Mein Formular zeigt die falsche Sprache oder das falsche Theme =

Ohne Angabe gelten Buchungssprache und Theme-Modus aus dem platzeo Dashboard. Prüfen Sie die Standardwerte unter Einstellungen → platzeo Reservations und die Attribute `lang` und `theme` am Block oder Shortcode.

= Welche Daten werden gespeichert und übertragen? =

Das Plugin speichert die Verbindungsdaten (verschlüsselt) und seine Einstellungen in der WordPress-Datenbank. Reservierungsdaten gehen vom Browser des Gastes direkt an platzeo und werden nur dort gespeichert.

Beide Formular-Modi senden anonyme Ereignisse zum Ablauf der Buchung (Schrittwechsel, Auswahl von Datum, Uhrzeit und Personenzahl, Absenden) mit einer zufälligen Sitzungs-ID an platzeo, damit Sie im Dashboard sehen, wo Gäste abbrechen. Dazu wird die Adresse der Seite übermittelt, auf der das Formular steht (ohne Suchparameter).

Jedes Buchungsformular auf einer Seite meldet seinen Aufruf selbst: Zwei Formulare zählen als zwei Aufrufe. Ausnahme: Mehrere native Formulare desselben Restaurants auf einer Seite melden zusammen einen. Unter Analytics im platzeo Dashboard zählen Sitzungen. Zwei iFrames auf einer Seite gehören zu einer Sitzung, ein natives Formular und ein iFrame auf derselben Seite zu zweien.

Im iFrame-Modus lädt der Browser des Gastes die Buchungsseite von platzeo. Im nativen Modus lädt er Logo und Titelbild Ihres Restaurants von platzeo. Schriften von Drittanbietern lädt das Plugin nicht. Nennen Sie platzeo in Ihrer Datenschutzerklärung.

= Was passiert beim Löschen des Plugins? =

Beim Löschen über die Plugin-Verwaltung entfernt das Plugin seine Einstellungen, die Verbindungsdaten und alle zwischengespeicherten Daten aus der WordPress-Datenbank. Eine Verbindung über den platzeo Login wird dabei auch in platzeo beendet. Ist platzeo in diesem Moment nicht erreichbar, bleibt sie dort unter Einstellungen → Anwendungen stehen, bis Sie sie trennen. Einen API-Schlüssel löschen Sie im platzeo Dashboard.

== Screenshots ==

1. Einstellungsseite - Verbindung herstellen
2. Buchungsformular-Block im Gutenberg-Editor
3. Buchungs-Button auf der Seite
4. Verfügbarkeits-Widget mit freien Terminen
5. Restaurant-Info-Karte

== Changelog ==

= 1.3.3 =
* Natives Formular: Verlangt Ihr Restaurant eine Telefonnummer, steht am Feld „Telefon“ statt „Telefon (optional)“, und das Formular prüft es vor dem Absenden.
* Natives Formular: Eine Fehlermeldung an einem Feld verschwindet schon beim Tippen. Bisher ging danach der erste Klick auf „Weiter“ manchmal verloren.

= 1.3.2 =
* Unter dem Formular steht statt der Textzeile „Powered by platzeo“ jetzt das platzeo-Abzeichen. Es nimmt die Textfarbe des Formulars an und passt so zum hellen und zum dunklen Theme.
* Verfügbarkeit: Ein Klick auf einen freien Termin öffnet das Formular mit Tag, Uhrzeit und Personenzahl dieses Termins, im Overlay und in einem Formular auf derselben Seite. Bisher musste der Gast beides im Formular noch einmal wählen.
* Overlay: Escape schließt es auch, während der Gast im Formular ist, und die Tab-Taste bleibt im Overlay, statt hinter ihm auf der Seite weiterzugehen.
* Natives Formular: In schmalen Spalten stehen Beschriftung und Wert in der Zusammenfassung untereinander. Werte wie Name und E-Mail-Adresse brachen bisher mitten im Wort um.
* Natives Formular: Ein Restaurant, das platzeo nicht kennt (ein Tippfehler im Shortcode), zeigt denselben Hinweis wie der iFrame statt einer Fehlerzeile.
* Natives Formular und Restaurant-Info senden die Sprache der Seite mit, damit platzeo in ihr antwortet. Mit einer platzeo-Version ohne diese Angabe funktioniert alles wie bisher.

= 1.3.1 =
* Formular ohne Karte (`seamless`) im iFrame: Ohne festes Theme richtet es sich jetzt nach dem Hintergrund Ihrer Seite. Auf einer dunklen Seite war ein helles Formular bisher nicht lesbar.
* `platzeo:booking-confirmed` nennt auch im iFrame und im Overlay den Status der Buchung (`detail.status`: `confirmed`, `pending`, `unverified`). Das native Formular meldet eine Buchung, deren E-Mail-Adresse noch bestätigt werden muss, jetzt ebenfalls als `unverified` (bisher `pending`).
* Verfügbarkeit: Auf einer Seite ohne Buchungsformular öffnet ein Klick auf einen Termin das Overlay, statt ins Leere zu springen. `link_to="modal"` öffnet das Overlay auch ohne Buchungs-Button auf der Seite (bisher führte der Klick zur platzeo Buchungsseite).
* Verfügbarkeit: Kann platzeo die Termine nicht liefern, steht an ihrer Stelle ein Link „Tisch reservieren“. Restaurant-Info zeigt bei einem Ausfall bis zu eine Woche lang den zuletzt geladenen Stand.
* Neue Adresse des Restaurants in platzeo: Das Standard-Restaurant folgt ihr von selbst, Verfügbarkeit und Restaurant-Info bleiben sichtbar, und die Einstellungsseite sagt, was sich geändert hat. Die Einstellungsseite fragt den Stand der Verbindung bei jedem Aufruf neu ab.
* Theme, Sprache, Primärfarbe und Kompakt-Modus aus den Plugin-Einstellungen gelten jetzt auch für Blöcke ohne eigene Angabe (bisher nur für Shortcodes). Der Block-Editor zeigt an, woher die Vorgabe kommt.
* Natives Formular: Beschriftungen in der Zusammenfassung werden nicht mehr mitten im Wort umbrochen.
* Natives Formular: Eine Seite mit mehreren Formularen desselben Restaurants zählt als ein Aufruf.
* Natives Formular: Die Sprache des Formulars wird mit der Buchung übermittelt.
* Löschen des Plugins beendet eine Verbindung über den platzeo Login auch in platzeo.
* Verbinden mit einem Konto ohne Berechtigung: Die Einstellungsseite sagt, wer verbinden kann.

= 1.3.0 =
* Verbindung: Die Anmelde-Adressen folgen der eingestellten Plattform-Adresse (neuer Filter `platzeo_oauth_base`). „Ablehnen“ und Fehler schließen das Anmeldefenster und erscheinen als Meldung auf der Einstellungsseite. Bei mehreren Restaurants folgt das Standard-Restaurant der neuen Verbindung. Das Plugin fragt nur noch Lesezugriff an.
* Verbindung: Die Erneuerung der Zugangsdaten läuft nur noch einmal gleichzeitig; eine Verbindung wird nicht mehr getrennt, weil zwei Seitenaufrufe sie gleichzeitig erneuern wollten. Beendet platzeo die Verbindung, zeigt die Einstellungsseite das an.
* Theme und Sprache: Ohne Angabe gelten jetzt die Einstellungen aus dem platzeo Dashboard. Bisher sendete das Plugin immer „hell“ und „Deutsch“ (Block: „automatisch“) und überschrieb damit das Dashboard. Die beiden unveränderten Standardwerte werden beim Update auf „wie im Dashboard“ gestellt.
* iFrame: Eine Primärfarbe machte die Adresse des iFrames ungültig; Farbe, `compact` und `seamless` gingen verloren. Behoben.
* iFrame: Höhenanpassung und Ereignisse funktionieren auch mit einer per `platzeo_api_base` eingestellten Plattform. Meldet die Buchungsseite ihre Höhe nicht, lässt sich der iFrame scrollen, statt das Formular abzuschneiden.
* Neues Attribut `sections` (`activities`, `events`, `all`): Aktivitäten und Veranstaltungen unter dem Formular.
* Natives Formular: „Weiter“ blieb nach korrekt ausgefüllten Feldern deaktiviert; behoben. Die Eingabe verliert beim Verlassen eines Feldes nicht mehr den Fokus (eine getippte Telefonnummer konnte verloren gehen).
* Natives Formular: Die Ereignisse zum Buchungsablauf kommen jetzt bei platzeo an (sie wurden vom Browser abgelehnt). Logo und Titelbild werden geladen. Texte auf Buttons und gewähltem Tag sind lesbar.
* Natives Formular wie die Buchungsseite: Woche beginnt am Montag, Blättern nur im buchbaren Zeitraum, Tage des Restaurants statt der Geräte-Uhr, Hinweis und Button-Text bei Anfragen, Fehlermeldungen in der Sprache des Formulars, eigene Felder mit fester ID, Impressum- und Datenschutz-Link, Haken bei erledigten Schritten, Hinweis auf die Bestätigungs-E-Mail, Bedienung per Tastatur.
* Natives Formular lädt keine Schriften mehr von Google Fonts.
* `platzeo:booking-confirmed` (nativ) enthält keine persönlichen Daten des Gastes mehr, nur Datum, Uhrzeit, Personenzahl und Status.
* Verfügbarkeit: „Heute“ und „Morgen“, Sprung zum Formular funktioniert (`link_to="form"`), kein „keine Termine“ mehr bei einem Fehler der Verbindung. Restaurant-Info: richtiger „heute“-Tag in der Zeitzone der Website.
* Buchungs-Button: erscheint auch ohne Verbindung (er öffnet die öffentliche Buchungsseite). Standardfarbe ist die Farbe Ihres Restaurants; Block und Shortcode sehen gleich aus.
* Block-Editor: Button, Verfügbarkeit und Restaurant-Info zeigen die echte Ausgabe statt Beispieldaten. Ausrichtung (weit, volle Breite) und zusätzliche CSS-Klassen wirken auf der Seite.
* Englische Übersetzung der Plugin-Oberfläche. Ansprache in der Oberfläche einheitlich „Sie“.
* Getestet mit WordPress 7.1.

= 1.2.0 =
* Neues Attribut `mode` für `[platzeo]` und den Buchungsformular-Block: `iframe` (neuer Standard, identisch zur platzeo Buchungsseite, automatische Höhenanpassung) oder `native`
* `theme`, `lang`, `compact` und `height` wirken wieder (waren in 1.1.0 ohne Funktion); neues Attribut `seamless`
* Natives Formular übernimmt jetzt Theme-Modus, Schrift, Eckenradius, Button-Stil, Kopfbereich (Logo, Titel, Begrüßungstext, Adresse, Hero-Bild), Schritt-Beschriftungen, Personen-/Uhrzeit-Auswahlstil, AGB-Opt-in, Bestätigungs-/Anfrage-Texte und die Buchungssprache (vollständige englische Übersetzung)
* Buchungs-Funnel-Ereignisse aus beiden Modi für die Analyse im platzeo Dashboard
* Buchungs-Button/Overlay gibt Theme, Sprache, Farbe und Widget-ID an das Formular weiter; Overlay-Höhe folgt dem Inhalt
* Jedes Widget hat eine eigene ID; `platzeo:*`-Events enthalten sie in `detail.id`
* Standardwerte „Kompakt-Modus" und „Minimale Höhe" aus den Plugin-Einstellungen werden vom Shortcode berücksichtigt
* Build-Skript `build-zip.ps1` für ein reproduzierbares Plugin-Zip

= 1.1.0 =
* Natives Buchungsformular ohne iframe (schneller, barrierefrei, im Theme-Stil)
* Individuelle Formularfelder und Newsletter-Opt-in aus dem platzeo Dashboard werden übernommen
* OAuth-Verbindung mit `state`-Prüfung; Verbindung bleibt bei temporären Serverfehlern erhalten
* Verfügbarkeits-Widget zeigt Datum im WordPress-Datumsformat und maximale Gästezahl
* Plattform-URL über Option/Filter `platzeo_api_base` konfigurierbar
* Fehlerbehebungen (Einstellungs-Link, Fehlermeldungen der API, Restaurant-Name in den Einstellungen)

= 1.0.0 =
* Erstveröffentlichung
* 4 Gutenberg-Blöcke: Buchungsformular, Buchungs-Button, Verfügbarkeit, Restaurant-Info
* 4 Shortcodes: [platzeo], [platzeo_button], [platzeo_availability], [platzeo_info]
* Dual-Authentifizierung: OAuth Login + API-Key
* Light/Dark/Auto Theme-Unterstützung
* Deutsch und Englisch

== Upgrade Notice ==

= 1.3.3 =
Das native Formular fragt nach der Telefonnummer, wenn Ihr Restaurant sie verlangt. Einstellungen und Verbindungen bleiben erhalten.

= 1.3.2 =
Freie Termine öffnen das Formular mit diesem Termin, das Overlay lässt sich mit Escape schließen, und das platzeo-Abzeichen ersetzt die Textzeile unter dem Formular. Einstellungen und Verbindungen bleiben erhalten.

= 1.3.1 =
Kleinere Korrekturen. Theme, Sprache und Kompakt-Modus aus den Plugin-Einstellungen gelten jetzt auch für Blöcke. Bestehende Verbindungen bleiben erhalten.

= 1.3.0 =
Wichtige Korrekturen für das native Formular und die Verbindung. Theme und Sprache folgen ohne eigene Angabe jetzt dem platzeo Dashboard. Bestehende Verbindungen bleiben erhalten.

= 1.2.0 =
Das Buchungsformular wird jetzt standardmäßig als iFrame der platzeo Buchungsseite eingebettet. Wer das native Formular aus 1.1.0 behalten möchte, setzt `mode="native"` im Shortcode bzw. „Darstellung: Nativ" im Block.

= 1.1.0 =
Natives Buchungsformular, individuelle Formularfelder und sicherere OAuth-Verbindung. Bestehende Verbindungen bleiben erhalten.

= 1.0.0 =
Erstveröffentlichung des platzeo Reservations Plugins.
