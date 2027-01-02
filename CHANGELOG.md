## ourMeals 0.8.0

- **☰ Auswahl** öffnet am PC die Liste aktiver Gerichte. Aus der Liste auf eine Mahlzeit ziehen oder auswählen und am Ziel **＋** drücken.
- Suche, Mahlzeitenfilter und mehrere Kategorien kombinieren. Nach Gewichtung, Name, Bewertung oder letztem Essen sortieren.
- Im Karteneditor lässt sich die Schaltfläche automatisch, immer oder nie anzeigen. Auf schmalen Karten öffnet sich die Liste über dem Plan.
- Nach dem Update Home Assistant neu starten und das Dashboard neu laden. Das Datenformat bleibt unverändert.

**English** · Open **Pick dishes** to filter, sort and drag dishes onto the plan. Choose automatic, always or never in the card editor. Restart Home Assistant and reload the dashboard after updating.

## ourMeals 0.7.0

- **5 Tage** zeigt heute und die nächsten vier Kalendertage. Die Ansicht rückt beim Tageswechsel automatisch weiter.
- Direkt auf der Karte umschalten oder unter **Karteneditor → Startansicht → 5 Tage ab heute** dauerhaft auswählen (`view: five_days`). Vorhandene Karten behalten ihre Startansicht.
- **Für 5 Tage vorschlagen** plant nur freie Mahlzeiten in diesem Zeitraum. Beim Wochenwechsel zeigt die Vorschau die Ziele der beiden Wochen getrennt. Rituale und Wiederholungspausen bleiben berücksichtigt.
- Auf breiten Karten greift automatisch die kompakte Tablet-Darstellung. Nach dem Update Home Assistant neu starten und das Dashboard neu laden. Das Datenformat bleibt unverändert.

**English** · Select **5 days** on the card or choose it as the default in the editor. The plan follows today and the next four days. Suggestions stay within that range and respect both calendar weeks. Restart Home Assistant and reload the dashboard after updating.

## ourMeals 0.6.1

- Die Wochenansicht nutzt auf breiten Karten automatisch zwei Kopfzeilen. Mahlzeiten und Uhrzeiten stehen neben den Gerichten. Mehrere Gerichte teilen sich eine Zeile, wenn der Platz reicht.
- Im Karteneditor lässt sich **Kompakte Woche auf breiten Karten** pro Karte deaktivieren. Die Tagesansichten und das Layout auf schmalen Karten bleiben erhalten.
- Nach dem Update Home Assistant neu starten und das Dashboard neu laden. Das Datenformat bleibt unverändert.

**English** · Wide cards automatically use a compact week layout with two toolbar rows and inline meal times. Disable **Compact week on wide cards** in the editor to use the previous layout. Restart Home Assistant and reload the dashboard after updating.

## ourMeals 0.6.0

- Geplante Gerichte mit der Maus oder am Griff **⠿** auf eine andere Mahlzeit ziehen. Teilnehmer bleiben erhalten.
- Gehaltenes Gericht schnell hin und her bewegen, beim roten Hinweis loslassen und das Löschen bestätigen. Alternativ einen Eintrag öffnen und **Aus Plan löschen** wählen.
- Bei Ritualen betrifft die Änderung nur den ausgewählten Termin. Das Löschen eines gegessenen Eintrags entfernt dessen Bewertungen aus der Statistik.
- **Vor dem Update eine JSON-Sicherung exportieren.** Das neue Datenformat 4 wird automatisch eingerichtet. Für einen Rückwechsel ist eine ältere Sicherung nötig. Home Assistant nach dem Update neu starten und das Dashboard neu laden.

**English** · Drag planned dishes to another slot. Shake a held dish or select **Delete from plan** and confirm. Only the selected occurrence is affected. Back up before upgrading to data format 4. Restart Home Assistant and reload the dashboard.

## ourMeals 0.5.0

- **Gerichte** öffnet eine Tabelle mit Häkchen. Mehrere Gerichte links markieren, eine Kategorie wählen und gemeinsam zuweisen oder entfernen.
- Zwischen **Kategorien**, **Mahlzeiten**, **Rituale**, **Eigenschaften** und **Bewertungen** wechseln. Auf Spaltenköpfe tippen, um zu sortieren. Beim seitlichen Scrollen bleiben die Namen sichtbar.
- Häkchen speichern sofort, Textfelder beim Verlassen. Einzelbewertungen weiterhin über den Termin im Plan ändern.
- Das Datenformat bleibt unverändert. Nach dem Update Home Assistant neu starten und das Dashboard neu laden.

**English** · Edit dishes in sortable tables with pinned names and automatic saving. Apply or remove a category for multiple dishes at once. Manage meal slots, rituals and properties, and compare ratings by person. Restart Home Assistant and reload the dashboard after updating.

## ourMeals 0.4.1

- **Freie Mahlzeiten füllen** öffnet die Vorschläge wieder. Die Karte verwendet für die Vorschlagsansicht einen eigenen Namen, damit Home Assistant sie mit seiner Eigenschaft `preview` nicht überschreibt.
- Der Browsertest bildet diese Eigenschaft jetzt in allen drei Ansichten nach.
- Nach dem Update Home Assistant neu starten und das Dashboard neu laden. Die Datenbank bleibt unverändert.

**English** · Fixed the suggestion screen in all three views by avoiding a name collision with Home Assistant's `preview` property. Restart Home Assistant and reload the dashboard after updating.

## ourMeals 0.4.0

- Direkt auf der Karte zwischen **Heute**, **Heute + Morgen** und **Woche** wechseln. Der Karteneditor legt die Startansicht fest.
- Vorschläge nur für die sichtbaren Tage erstellen und übernehmen. Bestehende Einträge und Rituale bleiben erhalten. Die Vorschau zeigt sonntags die Ziele beider Wochen getrennt, wenn auch Montag sichtbar ist.
- Der Plan zeigt den Haken vor dem Gericht und farbig gerahmte Kategorie-Emojis daneben. Auf das Gericht tippen, um Bewertungen zu bearbeiten. Das **＋** neben der Uhrzeit fügt ein Gericht hinzu.
- Nach dem Update Home Assistant neu starten und das Dashboard neu laden. Das Datenformat bleibt unverändert.

**English** · Switch views on the card. Suggestions cover visible days only and respect full-week limits. Compact dish rows show a check mark and category emoji. Tap a dish to rate it. Restart Home Assistant and reload the dashboard after updating.

## ourMeals 0.3.0

- **Karteneditor → Ansicht** bietet pro Karte eine Woche, heute und morgen oder nur heute. Bestehende Karten behalten die Wochenansicht.
- Unter **Gerichte → Details → Wöchentliches Ritual** feste Wochentage je Mahlzeit auswählen. Die Termine erscheinen automatisch im Plan und im Sensor.
- Ein einzelner Termin lässt sich ändern, verschieben oder auslassen. Nur bestätigte Essen fließen in die Statistik ein.
- Vor dem Update für einen möglichen Rückwechsel eine JSON-Sicherung anlegen. Die Datenübernahme erfolgt automatisch. Danach Home Assistant neu starten und das Dashboard neu laden.

**English** · Choose a weekly or compact day view per card. Set recurring weekly meal slots in dish details and change or skip individual occurrences. Back up for rollback before upgrading. Restart Home Assistant and reload the dashboard.

## ourMeals 0.2.0

- **Gerichte → Details** bietet Mehrfachkategorien, Zubereitungszeit, Kosten, Rezeptlink, Notizen und passende Mahlzeiten für den Zufallsplan.
- **Gerichte → Kategorien & Regeln** enthält acht anpassbare Startkategorien, frei wählbare Symbole und Farben sowie Regeln für bestimmte Wochentage und Mahlzeiten.
- Vorschläge halten Höchstwerte ein und berücksichtigen Mindestziele, Präferenzen und den vorhandenen Kindergartenplan. Die Vorschau berechnet die Wochenziele bei jeder Auswahl neu.
- Vor einem möglichen Rückwechsel auf 0.1.x eine Sicherung mit der alten Version anlegen. Das Update übernimmt vorhandene Daten automatisch. Nach dem Update Home Assistant neu starten und das Dashboard neu laden.

**English** · Multi-category dishes, optional recipe details and scoped weekly rules. The planner respects caps and prioritizes open goals. The live preview includes the selected suggestions. Back up before upgrading for rollback. Existing data migrates automatically.

## ourMeals 0.1.1

- **Gerichte** in der Karte öffnet die durchsuchbare Gerichteverwaltung. Einzelne Namen oder bis zu 1.000 Zeilen auf einmal ergänzen, ohne den Haushalt zu ersetzen.
- Gerichte lassen sich umbenennen, archivieren und wiederherstellen. Bestehende Bewertungen und Mahlzeiten bleiben erhalten.
- Neues Messer-und-Gabel-Logo für die Karte und die Integrationsübersicht ab Home Assistant 2026.3.
- Nach dem Update Home Assistant neu starten und das Dashboard neu laden. Kein erneuter Import erforderlich.

**English** · Search, add, bulk import, rename, archive and restore dishes without replacing household data. New fork and knife icon. Restart Home Assistant and reload the dashboard after updating.

## ourMeals 0.1.0

- Plan a week with configurable meal times, weekdays and default participants.
- Serve multiple dishes at one meal and collect optional 1–5 star ratings separately for each person and dish.
- Reuse dishes with autocomplete and review family or individual statistics.
- Preview weighted suggestions before filling free slots.
- Store data locally in SQLite with JSON backup and restore.
- Add the automatically loaded German or English dashboard card using the visual editor.

[Installation und Bedienung / Setup](https://github.com/gickowtf/ha-ourmeals#readme)
