# SPUR-Masterplan: Vom Quiz zum Freundeskreis

Stand: 1. Jänner 2027. Dieser Plan sagt, **was SPUR können soll und in welcher Reihenfolge wir es
bauen**. Der [UMBAU-PLAN](UMBAU-PLAN.md) bleibt das Logbuch (was ist gebaut, Bilder, Steckbriefe).
Wo sich beide widersprechen, gilt dieser Plan.

> **Neue Sitzung starten:** „Lies docs/MASTERPLAN.md und mach den nächsten offenen Schritt.“

---

## 1. Das Ziel

SPUR trainiert, was im Alltag zählt: **Menschen zuhören, sich merken, was sie erzählen, und später
von selbst darauf zurückkommen.** Die Figuren leben weiter, auch wenn du nicht da bist. Wer
aufmerksam war, fragt „Wie war Lissabon?“ und bekommt dafür die bessere Geschichte.

Drei Lernziele, in dieser Reihenfolge:

1. **Was Leute erzählen**: Einzelheiten behalten und später ansprechen.
2. **Termine, Zahlen, Vorhaben**: auch daran denken, etwas zur richtigen Zeit zu tun.
3. **Gelesenes behalten**: Texte in eigenen Worten wiedergeben.

**Was wir nicht versprechen:** Gedächtnisspiele machen nach heutigem Forschungsstand nicht
allgemein „klüger“; man wird vor allem in dem besser, was man übt. Deshalb üben wir direkt das
Verhalten, das du im Alltag brauchst, und holen später deine echten Leute dazu (Phase 8).

## 2. Was entschieden ist

| Thema | Entscheidung |
|---|---|
| Für wen | Erst für dich, später öffentlich. Nichts bauen, was das verbaut. |
| Zeit pro Tag | 3–5 Minuten sind ein voller Tag. |
| Zeit im Viertel | Läuft in echter Zeit. Verpasstes erzählen die Figuren kurz nach, nichts geht verloren. |
| Rückfragen | Du formulierst selbst (tippen oder diktieren). Ein Tipp-Knopf zeigt auf Wunsch eine Auswahl. |
| KI | Geschichten werden vorbereitet und geprüft. Live-KI ist nur ein Extra. |
| Figuren | 8 enge Freunde mit langen Geschichten: Emre, Sophie, Mia, Deniz, Marta, Oma Ilse, Frau Berger, Thomas. Die übrigen 29 sind Bekannte. |
| Freundschaft | Kühlt spürbar ab, aber ohne Strafe. Erreichte Stufen bleiben. |
| Herzen | Werden abgeschafft. |
| Themen | Alltag mit Tiefgang: auch Jobverlust, Trennung, eine Operation mit gutem Verlauf. Kein Tod, keine schweren Krankheiten. |
| Aktuelles | Jahreszeit, Feiertage, Region. Keine Nachrichten. |
| Bestand | Die 102 Gespräche und Texte bleiben als Vorgeschichte, Fortschritt und Stimmen auch. |
| Freigabe | Du liest pro Figur nur den groben Verlauf (halbe Seite), Einzelheiten bleiben Überraschung. |
| Echte Leute | Ja, später, nur auf dem Gerät und nie an eine KI. |
| Kosten | Null, solange die App privat ist. |
| Dein Name | Die Figuren verwenden ihn (nur als Text, die Stimmen sind vorab aufgenommen). Er bleibt auf dem Gerät. |
| Region | Österreich allgemein. |
| Ruhezeit für Push | Dynamisch nach deinem Rhythmus. Ohne Daten 8:00–21:30. Deine Wunschzeit gilt immer. |
| Diktieren | Über das Mikrofon der Handy-Tastatur. |

## 3. Was heute nicht stimmt

| Problem | Ursache | Gelöst in |
|---|---|---|
| Antworten immer gleich angeordnet | `seededShuffle` mischt fest nach Karten-ID (`src/screens/Lesson.jsx`) | 1.1 |
| Immer dieselben Fragen | Pro Teil 3–4 feste Fragen und ein Wiedersehen, kein Vorrat (445 Fragen für 102 Teile) | 2 |
| Fragen klingen nach Prüfung | 253 von 445 sind Freitext nach einem Detail | 2.2 |
| Push kommt selten | GitHub startet den Takt nur 3–5-mal am Tag statt 48-mal, das Zeitfenster ist 90 Minuten | 1.2 |
| Figuren ohne Leben | Jedes Gespräch steht für sich, Wiedersehen kennt die vergangene Zeit nicht | 4 |
| Halbes Jahr Pause bricht alles | Abstände enden bei 60 Tagen, danach ist alles gleichzeitig fällig | 2.3, 4.3 |
| Stand kann verloren gehen | Lag nur auf dem Handy, ohne Sicherung | 3 (fertig) |
| Leon ist dein „Enkel“, Oma Ilse deine „Großmutter“ | Fehler in `world.json` | 1.4 |

---

## 4. So funktioniert SPUR danach

### 4.1 Ein normaler Tag (3–5 Minuten)

1. **Wiedersehen** (etwa 1–1½ Min.): Jemand aus deinem Kreis hat etwas zu erzählen. Zuerst bist du
   dran: „Was fragst du Emre?“
2. **Neues** (etwa 2 Min.): ein kurzes Gespräch, mit ein oder zwei Zwischenfragen.
3. **Kurz erinnert** (etwa 1 Min.): 2–3 Fragen zu älteren Dingen, quer durch alle Leute.

Höchstens 8 Fragen pro Runde. Danach ist der Tag geschafft; wer mehr will, geht ins Viertel.

### 4.2 Merksachen statt fester Fragen

Die kleinste Einheit ist künftig eine **Merksache** („Emres Plattenspieler ist von 1974“), nicht
eine Frage. Jedes Gespräch hat 6–10 davon, jede Merksache mehrere Frageformen:

| Stufe | Form | Beispiel |
|---|---|---|
| 1 Wiedererkennen | Stimmt das?, Auswahl | „Was fehlte am Plattenspieler?“ mit 4 Kacheln |
| 2 Zuordnen | Wer war’s?, Reihenfolge, Was passt nicht? | „Wer sammelt Uhren?“ |
| 3 Erinnern | Kurze Antwort ohne Hilfe | „Was musste Emre nachbestellen?“ |
| 4 Erzählen | Frei wiedergeben | „Was weißt du noch vom Flohmarkt?“ |
| 5 Anwenden | Selbst ansprechen, ausrichten, daran denken | „Was fragst du Emre?“ |

Jede Merksache hat ein **Gewicht**: *Kern* (Emre hat einen Plattenspieler), *Detail* (von 1974),
*Beiwerk* (Udo Jürgens). Und sie kann **überholt** sein: Zieht Emre um, heißt die Frage „Wo wohnt
Emre *jetzt*?“, und die alte Adresse wird zur falschen Antwort. Das trainiert, Wissen zu
aktualisieren.

**Regeln für die Auswahl:**

- Reihenfolge der Antworten bei jedem Auftritt neu gemischt, falsche Antworten aus einem Vorrat.
- Pro Gespräch kommen 3–4 Merksachen dran, beim nächsten Mal bevorzugt andere.
- Dieselbe Frage in derselben Form frühestens nach 30 Tagen wieder.
- Nie zwei gleiche Formen direkt hintereinander, höchstens 2 Fragen pro Person am Stück.
- Wer sicher ist, bekommt schwerere Formen; nach einem Fehler geht es eine Stufe leichter weiter.
- Falsches kommt am Ende der Runde noch einmal, in anderer Form.

### 4.3 Abstände, auch für lange Pausen

- Neue Abstände: 1, 2, 4, 8, 16, 30, 60, **120, 240** Tage.
- **Die echte Pause zählt:** Wer etwas nach 180 Tagen noch weiß, springt direkt auf 240, statt die
  Stufen einzeln nachzuholen.
- Ein Fehler wirft zwei Stufen zurück, nicht auf null.
- Nach einer Pause gibt es nie einen Berg: höchstens 8 Fragen am Tag, *Kern* zuerst. *Beiwerk*,
  das länger als 90 Tage überfällig ist, wird still abgelegt. Auch echte Erinnerung behält das
  Wesentliche und verliert den Rest.

### 4.4 Das Leben der Figuren

Jeder enge Freund hat **Lebensstränge**, etwa „Plattenspieler“, „Jobwechsel“, „Mama in Graz“. Ein
Strang besteht aus Stationen mit Abstand in Tagen:

```json
{ "id": "emre-reise", "figur": "emre", "titel": "Die Reise",
  "stationen": [
    { "id": "plan",    "nach": 0,  "szene": "emre-reise-1", "merksachen": ["reise-wohin", "reise-mit-wem"] },
    { "id": "weg",     "nach": 9,  "ort": "anruf", "szene": "emre-reise-2" },
    { "id": "zurueck", "nach": 16, "szene": "emre-reise-3", "kurz": "emre-reise-3-kurz",
      "fragbar": { "woerter": ["reise", "urlaub", "lissabon"], "verwechslung": ["porto", "madrid"] } }
  ] }
```

- Ein Strang beginnt, wenn du die erste Station hörst, und läuft dann nach dem Kalender weiter.
- Pro Figur laufen höchstens 2 Stränge gleichzeitig, mit 2–3 Themen zum Nachfragen.
- Jede Station hat eine **volle** Fassung und eine **kurze** für den Fall, dass du sie verpasst hast.
- Die Figuren erzählen auch voneinander. Daraus entstehen Fragen wie „Wer hat dir das erzählt?“.
- Jahreszeit und Feiertage sind eigene kleine Stationen mit festem Datum.

### 4.5 Was passiert, wenn du weg warst

| Pause | Begrüßung | Was die Figur erzählt | Was du tust | Fragen |
|---|---|---|---|---|
| **Gleicher Tag** | „Du schon wieder? Schön!“ | Nichts Neues, eine Kleinigkeit | Plaudern, kein Druck | keine |
| **2 Tage** | „Hey! Und, weißt du noch …?“ | Der Strang geht einen Schritt weiter | 1 Rückfrage | Einzelheiten, frisch |
| **2 Wochen** | „Da bist du ja! Bei mir war was los.“ | 1–2 Stationen: eine kurz, die aktuelle voll | 1–2 Rückfragen | Kern und Details |
| **2 Monate** | „Mensch, wir haben uns ewig nicht gesehen.“ | Catch-up in 3 Punkten, dann die aktuelle Station | „Was ist das Letzte, das du weißt?“, dann Rückfragen | Kern |
| **Halbes Jahr** | Erst etwas zurückhaltend, dann herzlich | Größere Veränderung (neuer Job, Umzug), Rest in Kurzform | Miro frischt auf Wunsch auf, du knüpfst neu an | nur Kern, leicht beginnend |
| **Über ein Jahr** | „Ich hätte dich fast nicht erkannt!“ | „Die letzten zwölf Monate“ als Erzählung | Neustart mit Angebot, alles in Ruhe nachzuhören | nur Kern |

Nach langer Pause melden sich nicht alle auf einmal. Am ersten Tag kommt **eine** Person, die mit
der stärksten Freundschaft, danach täglich die nächste. Was du vergessen hast, wird ohne Vorwurf
neu erzählt.

### 4.6 Die Rückfrage, das Herzstück

1. Die Figur grüßt. Dann ist es kurz still, und du bist dran: **„Was fragst du Emre?“**
2. Du schreibst oder diktierst: „hey wie war lissabon“.
3. Die App erkennt das Thema über Stichwörter, direkt am Handy, ohne Internet und gratis.

| Deine Rückfrage | Reaktion |
|---|---|
| **Trifft ein offenes Thema** | Er strahlt und erzählt die volle Fassung mit einem Extra, das nur Aufmerksame hören. |
| **Fast, aber verwechselt** („Wie war Porto?“) | „Porto? Lissabon! Aber lieb, dass du fragst.“ Zählt halb. |
| **Altes Thema** | „Ach, der Plattenspieler! Läuft immer noch.“ Zählt als erinnert. |
| **Allgemein** („Wie geht’s?“) | Kurze Antwort, dann: „Und sonst? Weißt du noch, was ich vorhatte?“ |
| **Nicht erkannt** | „Hm, da komm ich nicht mit.“ Tipp-Knopf mit 3 Themen. Zählt nie als Fehler. |
| **Nichts eingefallen** | Er erzählt es trotzdem. Nichts geht verloren, nur das Extra bleibt zu. |

### 4.7 Vorhaben: im richtigen Moment daran denken

„Wenn du Sophie siehst, sag ihr bitte, dass die Uhr fertig ist.“ Beim nächsten Treffen mit Sophie
sagt die App **nichts**. Nur wenn du selbst daran denkst und es ansprichst, ist der Auftrag
erfüllt. Das trainiert genau das, was im Alltag schiefgeht. Auch Termine laufen so: „Ruf mich am
Donnerstag an, da hab ich das Gespräch.“

### 4.8 Spielgefühl ohne Herzen

- **Freundschaft** je Person in 5 Stufen: Bekannt, Vertraut, Freund, Enger Freund, Wie Familie.
  Sie wächst durch **Erinnern und Nachfragen**, nicht durch Minuten. Neue Stufen öffnen
  persönlichere Geschichten, Anrufe und Albumbilder.
- **Kontaktbuch** füllt sich mit dem, was du weißt. Was verblasst, wird blasser. Antippen frischt auf.
- **Serie** mit Augenmaß: 2 Ruhetage im Monat werden automatisch eingesetzt. Dazu ein Wochenziel
  „5 von 7 Tagen“, damit ein verpasster Tag nicht alles zerstört.
- **Wochenaufgabe**: „Richte 2 Dinge aus“, „Sprich 3 Leute auf etwas Altes an“.
- **Federn** bekommen einen Sinn: Ruhetage und Dinge für Miros Nest. Nie Inhalte oder Vorteile.
- **Schwere Bonusfrage** am Ende der Runde, freiwillig, mit doppelten Federn.

### 4.9 Mitteilungen, die sich lohnen

- Sie kommen aus den Strängen: „Emre ist zurück. Er hat Fotos dabei.“ Die App schickt dem Server
  die nächsten Texte samt Datum gleich mit, er muss sie nur noch zustellen.
- **Eine Mitteilung verrät nie die Antwort.** „Emre ist zurück“ ja, „aus Lissabon“ nein.
- Ein Tipp führt direkt zu dieser Person.
- Weiter höchstens 3 am Tag, keine nach dem Üben, seltener nach Pausen.

### 4.10 Live-KI: ein Extra, nie eine Stütze

- Alles muss **ohne** KI funktionieren. Sie springt nur ein, wenn die Stichwort-Erkennung eine
  Rückfrage nicht versteht, und antwortet kurz aus dem festen Wissen der Figur, nur als Text.
- Sie darf nichts Neues erfinden, was später als Merksache gelten könnte.
- **Grenze:** Googles Bedingungen (gültig seit 23. März 2026) erlauben bei Apps für Nutzer im
  EWR nur den bezahlten Zugang, nennen die Dienste „nicht für Verbraucher“ und verlangen 18+. Zum
  Testen bleibt sie ein Schalter bei dir; veröffentlicht wird ohne sie, oder wir entscheiden dann
  neu über Kosten und Anbieter.

---

## 5. Die Schritte

Aufwand in Sitzungen. Neue Screens kommen **zuerst in Figma** und werden dort abgenickt.

### Phase 1 · Sofort reparieren (1 Sitzung)

- [x] **1.1 Antworten neu mischen**, bei jedem Auftritt, auch Zwischenfragen und Reihenfolgen.
  Innerhalb eines Versuchs bleibt die Anordnung stehen.
- [x] **1.2 Push zuverlässig machen.** Takt alle 15 Minuten über Upstash QStash (gratis: 1.000
  Nachrichten am Tag, wir brauchen 96). Verpasste Fenster werden bis zu 3 Stunden nachgeholt.
  GitHub bleibt als Reserve; es schaltet Zeitpläne nach 60 Tagen ohne Aktivität ab.
  *Braucht dich:* QStash in Vercel bestätigen.
  *Stand 1.1.2027:* Code fertig (Nachholen bis 3 Stunden, dynamische Zeiten, Server legt den
  QStash-Zeitplan selbst an). QStash ist im Gratis-Tarif angelegt (Frankfurt) und mit dem
  Projekt verbunden. Der erste automatische Weckruf kam am 1.1.2027 um 14:45. Ob der Takt
  läuft, zeigt `/api/push/status`.
- [x] **1.3 Herzen entfernen.** Falsches kommt am Ende der Runde noch einmal. Die Belohnung
  „unendlich Herzen“ bei Serien-Meilensteinen wird durch Federn und einen Ruhetag ersetzt.
- [x] **1.4 Beziehungen korrigieren:** Leon wird Oma Ilses Enkel und dein Cousin. Alle 37 prüfen.

*Fertig, wenn* dieselbe Frage zweimal hintereinander anders aussieht und an 3 Tagen ohne Üben
jeweils mindestens 2 Mitteilungen ankommen.

### Phase 2 · Das neue Fragensystem (3–4 Sitzungen)

- [x] **2.1 Datenmodell Merksachen** mit Gewicht, Frageformen, falschen Antworten und „überholt
  durch“. Bestehende Fragen werden übernommen, dein Verlauf wandert mit.
- [x] **2.2 Auswahl** nach den Regeln in 4.2, dazu neue Formen: Wer war’s?, Was passt nicht?,
  Erzähl mir.
- [x] **2.3 Abstände** nach 4.3.
- [x] **2.4 Bestand aufstocken**: alle 69 Gespräche und 33 Texte auf 6–10 Merksachen, zusammen
  rund 800. Neue Aufnahmen sind dafür nicht nötig. Reihenfolge: zuerst, was bei dir bald fällig ist.
- [x] **2.5 Simulator**: spielt 365 Tage mit verschiedenen Nutzern durch (täglich, lückenhaft,
  halbes Jahr weg) und prüft die Regeln automatisch.

*Fertig, wenn* der Simulator keine gleiche Frage in gleicher Form innerhalb von 30 Tagen findet,
kein Tag mehr als 8 Fragen hat und dein bisheriger Fortschritt vollständig da ist.

*Stand 1.1.2027:* Fertig. 806 Merksachen in je mindestens vier Formen (dazu je Gespräch ein Wiedersehen und je Gespräch oder
Text eine Nacherzählung). Simulator: 5 Nutzertypen × 3 Durchläufe × 365 Tage ohne Regelverstoß.
Zwei bewusste Ausnahmen: Nacherzählen eines neuen Textes darf man in derselben Runde ein zweites
Mal versuchen, und bei sehr vergesslichen Nutzern stehen selten (2–4× im Jahr) zwei gleiche
Formen hintereinander.

### Phase 3 · Sicherung (1 Sitzung)

- [x] **3.1 Automatische Sicherung**, am Handy verschlüsselt, mit Wiederherstellungs-Code.
  *Stand 1.1.2027:* Einschalten unter Profil → „Sicherung“. Gesichert wird beim Verlassen der App
  und nach 20 Sekunden Ruhe. Der Name bleibt am Handy. Zurückholen dort oder beim ersten Start
  über „Ich war schon einmal hier“. Üben zwei Geräte mit einem Code, fragt SPUR, welcher Stand gilt.
- [x] **3.2 Export und Import als Datei** in den Einstellungen.
  *Stand 1.1.2027:* Im selben Blatt. Die Datei ist lesbar und enthält deinen Namen.

*Fertig, wenn* du die App löschst, neu installierst und mit dem Code alles wieder da ist.

### Phase 4 · Zeit und Wiedersehen, Probelauf mit Emre (4 Sitzungen)

- [ ] **4.1 Figma**: Wiedersehen, Rückfrage mit Tipp-Knopf, Catch-up, Rückkehr nach langer Pause.
  *Stand 2.1.2027:* 11 Screens in Reihe 11 („Zeit 1–11“), warten auf Freigabe. Noch zu richten: Miro
  fehlt auf „Zeit 10“, auf „Zeit 11“ sind noch Herzen, „Zeit 7“ und „Zeit 10“ bekommen die große Szene.
- [x] **4.2 Strang-Logik** mit Tests: Stationen, echte Zeit, Kurzfassungen, überholte Merksachen.
  *Stand 2.1.2027:* `src/engine/leben.js`. Wer etwas nur kurz gehört hat, wird auch nur danach gefragt.
- [x] **4.3 Pausen-Logik** nach der Tabelle in 4.5. Grenzen: 1, 7, 35, 120, 365 Tage. Höchstens eine
  Person am Tag. Die Anzeige dazu kommt mit den Screens.
- [x] **4.4 Rückfragen verstehen** über Stichwörter, mit Verwechslung und Tipp-Knopf.
  *Stand 2.1.2027:* `src/engine/rueckfrage.js`. Jedes Thema bringt Beispielsätze mit, die der
  Inhalts-Check gegenprüft. Nicht Verstandenes wird am Gerät gesammelt.
- [ ] **4.5 Inhalt Emre**: 2 Stränge mit je 5 Stationen, Begrüßungen für alle 6 Pausen, Stimmen.
  *Braucht dich:* eine halbe Seite freigeben ([figuren/emre.md](figuren/emre.md)).
- [ ] **4.6 Zeitmaschine** im Testlevel: „2 Tage / 2 Wochen / halbes Jahr später“ auf Knopfdruck.
  *Stand 2.1.2027:* Logik (`src/dev/zeitmaschine.js`) und eine eigene Testgeschichte sind da, die Knöpfe
  kommen mit den Screens.

*Fertig, wenn* du mit Emre alle sechs Pausen durchspielst und jede sich anders und echt anfühlt.
**Hier halten wir an und entscheiden, ob es sich gut anfühlt, bevor wir Inhalt für alle bauen.**

### Phase 5 · Spielgefühl (2–3 Sitzungen)

- [ ] **5.1 Freundschaft** mit 5 Stufen und eigener Feier.
- [ ] **5.2 Kontaktbuch**, das sich füllt und verblasst.
- [ ] **5.3 Serie, Ruhetage, Wochenziel, Wochenaufgabe.**
- [ ] **5.4 Tagesablauf** nach 4.1, ein großer Knopf „Los geht’s“.
- [ ] **5.5 Mitteilungen aus den Strängen**, Tipp führt zur Person.

*Fertig, wenn* eine normale Runde 3–5 Minuten dauert und du ohne Nachdenken weißt, was heute dran ist.

### Phase 6 · Der ganze Freundeskreis (je Figur 1 Sitzung, verteilt)

- [ ] **6.1** Sophie, Mia, Oma Ilse, Frau Berger
- [ ] **6.2** Deniz, Marta, Thomas
- [ ] **6.3 Querverbindungen** und Ausrichten („Sag Sophie …“, siehe 4.7)
- [ ] **6.4 Jahreszeiten und Feiertage**, mit österreichischer Färbung
- [ ] **6.5 Anrufe**: Figur ist unterwegs, du hörst nur die Stimme. Schwerer, weil kein Bild hilft.
- [ ] **6.6 Bilder** nebenher: Jana, Tobias, Kolja, Ida, dann Schule, Werkstatt, Sportplatz, Gasthof.

Umfang: 8 Freunde × 2 Stränge × 5 Stationen = 80 kurze Szenen, dazu etwa 48 Begrüßungen. Bei 5
neuen Szenen pro Woche reicht das rund 4 Monate. Danach kommt alle 3 Monate ein Nachschub.

### Phase 7 · Lesen und Fortschritt messen (2 Sitzungen)

- [ ] **7.1 Lesen** zieht in den Üben-Tab. Texte kommen auch aus dem Leben der Figuren: Omas
  Rezept, Martas Reisebericht, Thomas’ E-Mail.
- [ ] **7.2 Was du behältst**: im Profil „Nach 30 Tagen weißt du noch x von 10 Dingen“, mit Verlauf
  und je Lernziel.
- [ ] **7.3 Monats-Check**: eine frische Geschichte, Fragen am nächsten Tag und nach einer Woche.
  Gleicher Aufbau jeden Monat, damit die Werte vergleichbar sind.

### Phase 8 · Deine echten Leute (2 Sitzungen)

- [ ] **8.1 Eintragen** in 20 Sekunden: Name, was erzählt wurde, wann nachfragen.
- [ ] **8.2 Erinnern**: SPUR fragt dich erst ab („Was hatte Anna vor?“), bevor es die Notiz zeigt.
- [ ] **8.3 Schutz**: nur am Gerät, nie an eine KI. Mitteilungen ohne Namen und Inhalt. In die
  Sicherung nur, wenn du es einschaltest.

### Phase 9 · KI-Extra und Öffnung (später)

- [ ] **9.1 KI-Schalter** für nicht erkannte Rückfragen, nur bei dir (Grenzen in 4.10).
- [ ] **9.2 Testgruppe**: 3–5 Leute, 4 Wochen. Kommen sie nach Tag 7 und Tag 30 noch?
- [ ] **9.3 Öffentlich**: Konten, Datenschutzerklärung, Impressum, Löschen aller Daten, Kosten,
  Nutzungsrechte an Bildern und Stimmen, Vercel-Tarif. Keine medizinischen Versprechen.

---

## 6. Woran wir merken, dass es wirkt

| Frage | Messwert | Ziel |
|---|---|---|
| Behältst du mehr? | Richtig nach 30 Tagen, ohne Hilfe | steigt über 3 Monate |
| Wirst du aufmerksamer? | Rückfragen, die du ohne Tipp-Knopf stellst | über die Hälfte |
| Bleibt es abwechslungsreich? | Gleiche Frage in gleicher Form binnen 30 Tagen | 0 |
| Passt es in den Tag? | Dauer einer Runde | 3–5 Minuten |
| Kommst du wieder? | Geübte Tage pro Woche | 5 |
| Stören die Mitteilungen? | Anteil geöffnet | über 20 %, sonst weniger schicken |

Die Zielwerte sind Startwerte von mir, nach den ersten 4 Wochen passen wir sie an.

## 7. Risiken

| Risiko | Gegenmittel |
|---|---|
| Inhalt geht aus | Erst Probelauf mit Emre, dann Breite. Nachschub alle 3 Monate einplanen. |
| Figuren widersprechen sich | Ein Gedächtnisbuch je Figur (`docs/figuren/<id>.md`), automatische Prüfung auf überholte Merksachen. |
| Rückfrage wird nicht verstanden | Zählt nie als Fehler. Nicht erkannte Sätze sammeln wir am Gerät und ergänzen Stichwörter. |
| Fortschritt geht beim Umbau verloren | Sicherung vor der Umstellung, Test mit deinem echten Stand. |
| Gratis-Grenzen (Stimmen 10 Anfragen, Bilder etwa 16 am Tag) | Ganze Szenenpakete pro Anfrage, Bilder nebenher. |
| Du kennst die Antworten schon | Du liest nur grobe Verläufe, Testlevel nutzt eigene Geschichten. |

## 8. Bewusst nicht jetzt

Namen und Gesichter, Gedächtnispalast und Zahlenspiele (nicht unter deinen Zielen), Ranglisten,
aktuelle Nachrichten, freies Chatten mit Figuren, Figuren, die nach deinem Leben fragen.

## 9. Was ich von dir brauche

1. **Jetzt:** Plan freigeben oder ändern.
2. **Phase 1:** QStash in Vercel bestätigen (gratis).
3. **Phase 4:** Figma-Screens abnicken und Emres groben Verlauf lesen.
4. **Phase 6:** pro Freund eine halbe Seite freigeben.
