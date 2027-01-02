# <img src="custom_components/ourmeals/brand/icon.png" width="38" alt=""> ourMeals

A local meal planner for Home Assistant. Plan several dishes for one meal, choose who shares each dish, and record individual ratings from a single family screen.

[Deutsch](#einrichtung) · [English](#installation) · [Releases](https://github.com/gickowtf/ha-ourmeals/releases)

## Einrichtung

1. In HACS unter **Benutzerdefinierte Repositories** die URL `https://github.com/gickowtf/ha-ourmeals` mit dem Typ **Integration** hinzufügen. Anschließend **ourMeals** herunterladen.
2. Home Assistant neu starten. Unter **Einstellungen → Geräte & Dienste → Integration hinzufügen** nach **ourMeals** suchen.
3. Die Namen aller Haushaltsmitglieder durch Kommas getrennt eingeben. Eigene Home-Assistant-Konten sind für die Abstimmung nicht erforderlich.
4. Die Dashboard-Seite neu laden und über **Karte hinzufügen** die Karte **ourMeals** auswählen. Sie wird als Modul geladen. Keine zusätzliche Dashboard-Ressource eintragen.
5. Als Administrator in der Karte unter **Einstellungen** Wochentage, Uhrzeiten, Standardteilnehmer, Bewertungen und Zufallsplanung je Mahlzeit festlegen. Ohne Vorauswahl sind alle dabei. Zum Schluss die Einstellungen speichern.

Alternativ den Inhalt von `ourmeals.zip` in das Verzeichnis `config/custom_components/ourmeals/` entpacken. Die Datei `manifest.json` muss direkt darin liegen. Weiter mit Schritt 2.

### Ansicht je Dashboard-Karte

Oben auf der Karte wechselst du direkt zwischen **Heute**, **Heute + Morgen**, **5 Tage** und **Woche**. Die Auswahl gilt für diese Karte, bis sie neu geladen wird. Unter **Karteneditor → Startansicht** legst du fest, welche Ansicht danach erscheint. Alle Karten verwenden denselben Haushalt.

| Ansicht | YAML-Wert für `view` | Anzeige |
|---|---|---|
| Eine Woche | `week` | Montag bis Sonntag mit Navigation, Zufallsplanung und optionalen Wochenzielen. Standard für vorhandene Karten. |
| 5 Tage ab heute | `five_days` | Heute und die vier folgenden Kalendertage. Beim Tageswechsel rückt der Plan automatisch einen Tag weiter. |
| Heute + Morgen | `today_tomorrow` | Zwei aufeinanderfolgende Tage, auch von Sonntag auf Montag. |
| Nur heute | `today` | Nur der aktuelle Tag in der Zeitzone von Home Assistant. |

Auf breiten Karten ab 880 Pixeln Innenbreite nutzen **5 Tage** und **Woche** automatisch zwei Kopfzeilen. Uhrzeit und Mahlzeit stehen neben den Gerichten. Auch auf dem Tablet bleiben die Namen und die Griffe zum Verschieben sichtbar. Über **Karteneditor → 5 Tage und Woche auf breiten Karten kompakt anzeigen** kannst du für jede Karte zum bisherigen Layout zurückkehren (`compact_week: false`). Für einen reinen Wochenplan auf dem Wanddisplay kannst du die Wochenziele unter dem Plan ausblenden (`show_goals: false`). Viele Einträge oder lange Namen dürfen weiterhin umbrechen.

Die Tagesansichten folgen dem lokalen Tageswechsel. Beim Wechsel zu **Woche** öffnet sich die aktuelle Woche. Wenn du vor- oder zurückblätterst, bleibt die gewählte Woche stehen. Mit **Diese Woche** kehrst du zur automatischen Anzeige zurück.

Ein **✓** vor dem Gericht bedeutet, dass es als gegessen bestätigt wurde. **↻** kennzeichnet ein Ritual. Die farbig umrahmten Emojis zeigen die Kategorien. Essen nur einzelne Personen mit, stehen ihre Namen beim Gericht. Tippe auf das Gericht, um Kategorienamen zu lesen oder Sterne zu vergeben.

### Gerichte direkt aus der Auswahl einplanen

**☰ Auswahl** öffnet die Liste aller aktiven Gerichte. Sie steht rechts neben dem Plan, bei weniger als 740 Pixeln Karteninnenbreite darüber. Ziehe ein Gericht auf den gewünschten Tag und die passende Mahlzeit. Alternativ wähle es mit einem Klick aus und drücke **＋** am Ziel. Escape hebt die Auswahl auf.

- Ein neuer Eintrag übernimmt die Standardteilnehmer der Zielmahlzeit. Andere Gerichte bleiben dort erhalten. Die Vorlage bleibt in der Liste. Durch Ziehen im Plan verschiebst du dagegen einen vorhandenen Eintrag.
- Suche und Filter für Mahlzeit und Kategorien lassen sich kombinieren. Alle angehakten Kategorien müssen passen. Gerichte ohne Einschränkung der Mahlzeit passen zu jeder Mahlzeit. Die Filter bleiben beim Einplanen erhalten.
- **Gewichtung** sortiert nach den eingestellten Werten für Geschmack und Abwechslung. Die Punkte nutzen die Familienwertung (ohne Bewertung 3 von 5) und den Abstand zum nächsten geplanten oder gegessenen Vorkommen bis maximal 28 Tage. Bezugstag ist heute, bei anderen Wochen der angezeigte Montag. Die Punkte sind keine Prozentangabe. Der automatische Planer prüft zusätzlich Ziele, Grenzen und die Teilnehmer des konkreten Termins. Für die manuelle Planung bleiben auch Rituale und rein manuelle Gerichte verfügbar.
- Weitere Sortierungen sind **A–Z**, **Bewertung** und **Am längsten her**. Letztere zeigt noch nie gegessene Gerichte zuerst.

Unter **Karteneditor → Gerichteauswahl neben dem Plan** bestimmt **Automatisch** (`dish_sidebar: auto`) anhand des primären Zeigegeräts, ob die Schaltfläche erscheint. Dazu muss es präzise zeigen und über Elemente fahren können. Bei Hybridgeräten kannst du **Immer** (`always`) oder **Nie** (`never`) wählen. Die Einstellung gilt je Karte.

### Gerichte verschieben und löschen

- **Verschieben** – Ziehe ein geplantes Gericht mit der Maus oder auf dem Touchscreen am Griff **⠿** auf eine andere sichtbare Mahlzeit. Lass über dem hervorgehobenen Ziel los. Die Teilnehmer bleiben beim Gericht. Bereits eingetragene Gerichte bleiben am Ziel erhalten. Außerhalb eines Ziels loslassen oder Escape drücken bricht das Verschieben ab.
- **Andere Woche** – Tippe auf das Gericht, ändere Datum und Mahlzeit und wähle **Plan speichern**. So funktioniert das Umplanen auch ohne Ziehen.
- **Schütteln** – Bewege das gehaltene Gericht schnell mehrmals nach links und rechts. Sobald der rote Löschhinweis erscheint, lass los und bestätige oder brich ab. Das Handy selbst bleibt ruhig.
- **Aus Plan löschen** – Tippe auf einen Eintrag und wähle diese Schaltfläche. Sie ist auch bei ausgefallenen und gegessenen Gerichten verfügbar. Bei einem gegessenen Eintrag werden die zugehörigen Bewertungen und die Zählung für diesen Termin entfernt. Andere Termine und der Eintrag in der Gerichteverwaltung bleiben erhalten.
- **Ausgefallen** lässt einen durchgestrichenen Eintrag im Plan und blockiert die Mahlzeit für Vorschläge. Löschen gibt sie wieder frei, sobald dort kein weiterer Eintrag steht. Bei Ritualen gilt das Verschieben oder Löschen nur für den gewählten Termin.

### Wöchentliche Rituale

Für selbst gebackenes Brot am Sonntagabend ist die Einrichtung in der Karte in wenigen Schritten erledigt.

1. **Gerichte** öffnen und das Brot bei Bedarf einmal hinzufügen.
2. In der Tabelle **Rituale** die Mahlzeit **Abendessen** wählen.
3. In der Zeile des Brots **So** anhaken. Die Karte speichert sofort.

Mehrere Wochentage und Mahlzeiten sind möglich. Die angezeigten Wochentage entsprechen den Einstellungen der jeweiligen Mahlzeit. Die Termine beginnen ab dem Tag der Einrichtung und verwenden die Standardteilnehmer. Ein Ritual ist auch ohne Zufallsplanung aktiv. Die Wochenziele und der Sensor berücksichtigen es als geplantes Essen. Erst **Als gegessen speichern** zählt das Gericht in der Statistik.

Ein Ritual hat Vorrang vor Zufallsvorschlägen. Das Gericht wird nicht zusätzlich ausgelost. Andere manuell eingetragene Gerichte bleiben am selben Termin erhalten. Ein bereits eingetragenes identisches Gericht erscheint nur einmal.

Über den mit **↻** markierten Eintrag kannst du einen einzelnen Termin ändern, verschieben oder mit **Diesmal auslassen** absagen. Die Folgewochen bleiben dabei unverändert. Zum Beenden entferne die Haken in der Tabelle **Rituale**. Automatisch angezeigte Termine ohne eigene Speicherung entfallen dann. Bereits einzeln gespeicherte Termine, Ausnahmen und Bewertungen bleiben erhalten. Im Archiv pausiert die Wiederholung.

### Gerichte verwalten

Über **Gerichte → ＋ Gerichte hinzufügen** oben in der Karte kannst du einzelne Namen oder eine ganze Liste einfügen. Pro Zeile steht ein Gericht. Wähle **Hinzufügen**. Beispiel zum Kopieren

```text
Spaghetti Bolognese
Kartoffelgratin
Pfannkuchen
```

Bis zu 1.000 Namen mit je 100 Zeichen pro Vorgang. Leere Zeilen, doppelte Namen und bereits archivierte Gerichte werden übersprungen. Nur neue Namen kommen hinzu. Die Liste ändert keine Planeinträge oder Bewertungen. Der JSON-Import in den Einstellungen ist weiterhin ausschließlich für die vollständige Wiederherstellung gedacht.

Unter **Gerichte** öffnet sich die Tabelle **Kategorien**. Über die Auswahlliste wechselst du zwischen fünf Tabellen. Beim seitlichen Scrollen bleiben die Namen links stehen. Tippe auf einen Spaltenkopf zum Sortieren und erneut für die umgekehrte Reihenfolge. Die Suche und die Kategoriefilter lassen sich kombinieren.

| Tabelle | Bedienung |
|---|---|
| Kategorien | Einzelne Haken direkt setzen. Für mehrere Gerichte links die Namen markieren, oben eine Kategorie wählen und **Zuweisen** oder **Entfernen** antippen. |
| Mahlzeiten | **Zufall** aktiviert die Vorschläge für ein Gericht. Wähle die passenden Mahlzeiten. Ohne Haken bei den Mahlzeiten sind alle erlaubt. Rituale sind vom Zufallsplan ausgenommen. |
| Rituale | Mahlzeit auswählen und Wochentage anhaken. Ein Strich kennzeichnet nicht verfügbare Tage. |
| Eigenschaften | Namen, Minuten, Gesamtkosten in Euro, Rezeptlink und Notizen direkt ändern. **Archivieren** steht rechts am Zeilenende. Im **Archiv** kannst du das Gericht wiederherstellen. |
| Bewertungen | Familienwertung, Anzahl gegessener Mahlzeiten und Durchschnitte je Person vergleichen. Einzelne Sterne änderst du am jeweiligen Termin im Plan. |

Haken speichern sofort, Textfelder beim Verlassen. Warte vor dem Schließen des Dashboards auf **Gespeichert**. Die Auswahl für Sammeländerungen wird beim Filtern oder Wechsel der Tabelle aufgehoben. Umbenennen aktualisiert auch frühere Wochen. Archivierte Gerichte verschwinden aus den Vorschlägen und der Autovervollständigung. Bisherige Einträge und Bewertungen bleiben erhalten.

Zur Verwaltung sind dieselben Steuerrechte wie für das Planen nötig. Nach einem Update Home Assistant neu starten und das Dashboard neu laden. Die Integration liefert ihr eigenes Logo für Home Assistant ab 2026.3 mit. Die Karte lädt das Logo direkt.

### Kategorien, Gerichtedetails und Wochenziele

1. Als Administrator unter **Gerichte → Kategorien & Regeln** die acht Beispielkategorien anpassen oder eigene mit Emoji, Farbe und Namen anlegen. Regeln sind anfangs leer. Kategoriezuordnungen und Regeln werden beim Entfernen einer verwendeten Kategorie nach Bestätigung mit entfernt. Die Gerichte und ihre Bewertungen bleiben erhalten.
2. Unter **Gerichte → Kategorien** pro Gericht beliebig viele Kategorien anhaken. Die manuelle Planung bleibt frei.
3. Unter **Gerichte → Kategorien & Regeln → ＋ Regel** Kategorie, Ziel, Wochentage und Mahlzeiten wählen. Ohne ausgewählte Mahlzeiten gilt die Regel für alle. Speichern. Die Wochenübersicht erscheint unter dem Plan und lässt sich im Karteneditor ausblenden.

| Beispiel | Einstellung | Wirkung |
|---|---|---|
| Fast Food | Höchstens 1, Abendessen | Nach dem ersten Fast-Food-Abend wird kein weiterer vorgeschlagen. |
| High Protein | Mindestens 3, Mittagessen und Abendessen | Der Planer bevorzugt Gerichte, die noch offene Ziele erfüllen. |
| Schnell | Bevorzugen, Montag bis Freitag | Passende Gerichte haben unter der Woche das dreifache Auswahlgewicht. |

Die Wochenziele berücksichtigen geplante und gegessene Einträge von Montag bis Sonntag. Ausgefallene Einträge zählen nicht. Pro Datum und Mahlzeit zählt jede Kategorie einmal, auch wenn zwei Personen verschiedene Nudelgerichte essen. Ein Gericht kann mehrere Ziele erfüllen. Die Vorschau zeigt live die Folgen der angehakten Vorschläge. Kategorien beziehen sich immer auf die aktuelle Zuordnung, auch in früheren Wochen.

Bei **Abwechslung** lässt sich z. B. der Kindergarten auswählen. Kommt eine Kategorie dort am Vortag oder früher am selben Tag im vorhandenen Plan vor, sinkt das Auswahlgewicht auf ein Viertel. Ein vorhandener Eintrag namens „Kindergarten“ ist anfangs vorausgewählt. Ohne Auswahl ist diese Funktion aus. Die Kategorien werden vom Haushalt vergeben.

Der Planer prüft zuerst Obergrenzen und die Eignung der Gerichte. Er sucht dann nach Vorschlägen, die möglichst viele offene Mindestziele abdecken. Er probiert mehrere Kombinationen aus und bevorzugt einen Plan mit weniger offenen Zielen. Er garantiert keine optimale Lösung. Manuell eingeplante Gerichte bleiben auch bei Überschreitungen stehen. Noch offene Mindestziele und überschrittene Grenzen sind in der Wochenübersicht zu sehen.

### Am Familientisch

- Das **＋** neben der Uhrzeit legt einen Eintrag an. Beim Speichern merkt sich ourMeals den Namen. Beim nächsten Mal reicht ein Teil davon, etwa „Spag“. Großschreibung und zusätzliche Leerzeichen erzeugen kein zweites Gericht.
- Für verschiedene Teller beim selben Abendessen **＋** mehrfach verwenden. Die Haken gelten pro Gericht. Wer auch Nachtisch isst, kann bei beiden Gerichten dabei sein.
- **Plan speichern** merkt ein Essen vor. Über das Gericht lassen sich Datum, Mahlzeit, Name und Teilnehmer ändern. **Ausgefallen** lässt den Eintrag sichtbar und blockiert Zufallsvorschläge für diesen Termin.
- **Als gegessen speichern** zählt das Gericht einmal. Anwesende ohne Sterne zählen als Teilnehmer. Erneutes Tippen auf denselben Stern löscht eine Wertung. Bei einem korrigierten Ergebnis bleibt die Anzahl gleich.
- Vor der Änderung von Gericht oder Datum eines bestätigten Essens die Bestätigung zurücknehmen. Dabei gehen die Sterne dieses Eintrags verloren. Einträge mit Historie schützen verwendete Personen und Mahlzeiten vor dem Löschen. Umbenennen ändert auch die Anzeige alter Einträge.

### Wie die Vorschläge zustande kommen

Die Statistik berechnet für jedes Gericht zunächst den persönlichen Mittelwert. Aus diesen Werten entsteht die Familienwertung. Wer öfter abstimmt, hat damit dasselbe Gewicht wie andere Personen. Fehlende Sterne werden ausgelassen.

Die Vorschläge betreffen nur freie, freigeschaltete Mahlzeiten ab heute im sichtbaren Zeitraum. **Für heute vorschlagen** berücksichtigt nur den aktuellen Tag, **Für beide Tage vorschlagen** zusätzlich morgen. **Für 5 Tage vorschlagen** reicht von heute bis einschließlich des vierten Folgetags. **Freie Mahlzeiten füllen** gilt für die angezeigte Woche. Erst **Auswahl einplanen** speichert die angehakten Vorschläge.

Wochenziele und Obergrenzen berücksichtigen auch Einträge außerhalb des sichtbaren Zeitraums in derselben Woche. Enthält die Vorschau für **5 Tage** oder **Heute + Morgen** einen Wochenwechsel, zeigt sie die Ziele pro Kalenderwoche getrennt an. Pro Woche erscheint jedes vorgeschlagene Gericht höchstens einmal. Der Mindestabstand gilt über Wochengrenzen hinweg zu geplanten und gegessenen Gerichten vor und nach dem Termin. Bei sieben Tagen Abstand ist das nächste Wochenende am selben Wochentag wieder möglich.

Die Auswahl wird ausgelost. Die relative Gewichtung ergibt sich aus der quadrierten Gruppenwertung geteilt durch 25 und dem zeitlichen Abstand zum nächsten Vorkommen, der bei 28 Tagen den Maximalwert erreicht. Beide Anteile haben getrennt einstellbare Gewichte von 0 bis 100. Unbewertete Gerichte starten mit einem neutralen Rechenwert von 3. In der Vorschau stehen die tatsächliche Gruppenwertung und das letzte Essensdatum. Nur ausgewählte Vorschläge werden übernommen. Wenn Gerichte fehlen, bleiben Felder frei.

### Daten und Zugriffsrechte

Vor dem Update auf 0.6.0 eine JSON-Sicherung mit der bisherigen Version exportieren. ourMeals aktualisiert die Daten automatisch auf Format 4. Darin speichert es die Kennungen gelöschter Ritualtermine, damit diese nicht erneut erscheinen. Ältere Versionen können Sicherungen im neuen Format nicht lesen.

- Ein Haushalt pro Installation. Die Daten liegen in `ourmeals.sqlite3` im Home-Assistant-Konfigurationsverzeichnis. Die Integration speichert den Haushalt als versioniertes JSON-Dokument in einer SQLite-Transaktion. Die Datei bleibt beim Entfernen der Integration erhalten. Bei der erneuten Einrichtung wird der vorhandene Haushalt geladen.
- Administratoren können die gespeicherten Daten in den Karteneinstellungen als JSON exportieren und wiederherstellen. Der Import ersetzt nach Bestätigung den gesamten Haushalt. Vorher sichern. Sicherungen enthalten Namen und persönliche Bewertungen. Der Import über die Karte ist auf 5 MB begrenzt.
- Die Leserechte am Plan-Sensor geben Zugriff auf den gemeinsamen Wochenplan und die Bewertungen. Änderungen erfordern zusätzlich Steuerrechte. Die Verwaltung des Haushalts und der Datensicherung ist Administratoren vorbehalten.
- Der Sensor `sensor.ourmeals` liefert die Revision. Seine Attribute `date`, `meals` und `pending` enthalten das lokale Datum, heutige Gerichte und die Zahl der noch geplanten Gerichte. Der Recorder kann diese Attribute speichern. Der Sensor muss für eingeschränkte Benutzer aktiviert sein.
- Wenn ein anderes Gerät während der Bearbeitung speichert, die Ansicht über **Zurück** neu laden und die Änderung wiederholen.

## Installation

1. Add `https://github.com/gickowtf/ha-ourmeals` to HACS as a custom **Integration** repository. Download ourMeals and restart Home Assistant. For manual installation, extract the release ZIP directly into `config/custom_components/ourmeals/`.
2. Go to **Settings → Devices & services → Add integration → ourMeals** and enter comma-separated household names.
3. Reload the dashboard and select **ourMeals** in the card picker. The integration loads the frontend module automatically. The visual card editor supports title, language and the update sensor. If the entity was renamed, select its actual ID.
4. Open **Settings** inside the card as an administrator to configure members, meal times, weekdays, default participants, rating options and planning weights.

Add multiple dishes per meal using **＋** next to the time. Each dish has independent attendees and optional stars. A check mark before a dish means it was eaten. Framed emoji show categories. Tap the dish to see category names or edit ratings. The family average gives each person's average equal weight. Review suggestions before applying them. Existing entries are preserved.

The household is stored in `ourmeals.sqlite3` in the HA configuration directory and survives removal. Anyone with sensor read access can view the shared plan and ratings. Editing requires control permission. Admins can export personal data or replace all data from a backup. Export before importing. Imports are limited to 5 MB.

### Dish sidebar

Open **☰ Pick dishes** and drag an active dish onto a meal slot, or select it and press **＋** at the destination. This creates a new entry with the slot’s default participants. The source and other meals remain intact. Search by name and filter by meal slot and any combination of required categories. Filters persist between drops.

Sort by weight, name, rating or least recently eaten. Weight combines the household taste and variety settings with the family rating and the gap to the nearest occurrence, relative to today or the Monday of another displayed week. These are base points before slot-specific planning rules.

The card editor’s **Dish sidebar** setting (`dish_sidebar`) supports `auto` (primary pointer is fine and supports hover), `always` and `never`. On narrow cards the picker opens above the plan.

### Move and delete entries

Drag a planned dish to a highlighted meal slot with the mouse or use the **⠿** handle on a touchscreen. Existing dishes at the destination and the dish’s participants are preserved. For other weeks, edit the date and meal slot directly.

Quickly shake the held dish left and right until the red prompt appears. Release and confirm or cancel. You can also tap any entry and choose **Delete from plan**. Deleting an eaten entry removes its ratings and updates the statistics. The dish stays in the library. Deleting the last entry frees the slot for suggestions. Moving or deleting a recurring meal affects only that occurrence.

### Dish library

Open **Dishes → ＋ Add dishes** and paste one name per line. **Add** appends up to 1,000 dishes at once, with up to 100 characters per name. Existing, repeated and archived names are skipped. The planner and ratings are preserved. Edit names in **Properties** to update all weeks while retaining history. **Archive** hides a dish from autocomplete and automatic planning. In **Properties**, choose **Archive → Restore** to use it again. Managing dishes requires the same control permission as planning.

Use the selector in **Dishes** to switch tables. Tap a header to sort. Dish names stay visible when scrolling sideways. Checkboxes save immediately and text fields save on blur. Wait for **Saved** before closing the dashboard.

- **Categories** supports both individual checkboxes and bulk changes. Select dish names on the left, choose a category and press **Assign** or **Remove**. Filtering or switching tables clears the selection.
- **Meals** controls suggestion eligibility and allowed meal slots.
- **Rituals** sets recurring weekdays for the selected meal slot.
- **Properties** lets you edit names, preparation time, price in euros, recipe links and notes or archive a dish.
- **Ratings** shows family and individual averages and meal counts. Edit ratings on the plan.

### Categories and planning

Admins can edit categories, colors, emoji and weekly rules via **Dishes → Categories & rules**. Assign one or more categories under **Dishes → Categories**. With no slots selected, the dish can appear in any enabled slot. The library filters by all selected categories together.

Each category counts once per date and meal slot, across planned and eaten dishes. Cancelled entries are excluded. Rules can be scoped to weekdays and meal slots. Suggestions respect maximums and try to reach minimums. A matching preference triples the selection weight. **Variety** reduces the weight to one quarter for categories already scheduled in selected slots earlier today or the previous day. Manual plans remain unrestricted. The weekly summary and preview show any unmet targets. Turn off **Show weekly goals** in the card editor to hide the summary on the plan.

### Card views and weekly rituals

At a card content width of 880 pixels or more, the week and five-day plans use two toolbar rows and places meal times alongside dishes. Disable **Compact 5-day and week views on wide cards** in the card editor to restore the previous layout. Long entries wrap as needed. Hide goal summaries with `show_goals: false` if space is limited.

Switch between **Today**, **Today + tomorrow**, **5 days** and **Week** directly on the card. Reloading the card restores the **Card editor → Default view** setting (`today`, `today_tomorrow`, `five_days` or `week`, the default). The five-day view shows today and the next four calendar days. Day views follow Home Assistant's local date across week and year boundaries. Switching to week view opens the current week.

Suggestions fill only visible, enabled, empty slots from today onwards. Apply the selection to save it. Weekly targets and limits include meals on hidden days. When a preview crosses a week boundary it shows separate totals for each week. Repeat intervals still apply across the week boundary.

For a fixed meal such as homemade bread every Sunday evening, open **Dishes → Rituals**, choose **Dinner** and check **Su** in the bread row. Choose any combination of the available weekdays and meal slots. Meals appear from setup day onwards, using the slot's default participants. The planner reserves these slots and excludes recurring dishes from random suggestions. Planned rituals count towards weekly goals. Confirm them as eaten for statistics.

Edit a single occurrence or select **Skip this time** without changing future weeks. Clear the repeat checkboxes to end the series. Only individually saved occurrences, ratings and exceptions are retained after removal. Archiving pauses recurrence.

Export a backup before updating to 0.6.0 for rollback. Existing data and older backups upgrade automatically to format 4, which tracks deleted recurring occurrences. Earlier releases cannot read format 4 backups.

### Optional YAML

```yaml
type: custom:ourmeals-card
title: ourMeals
view: week
compact_week: true
dish_sidebar: auto
language: de
entity: sensor.ourmeals
show_goals: true
```

Omit `language` to follow the Home Assistant UI. The default names of the initial slots follow the server language and are editable.

## Development

Run `python -m unittest discover -s tests -v` and `node --check custom_components/ourmeals/www/ourmeals-card.js`. For the browser test, install Playwright and Chromium, then run `python tests/browser.py`. CI also loads the integration in a clean Home Assistant container. Release commits use the exact subject `Release ourMeals X.Y.Z` and must match the manifest version.
