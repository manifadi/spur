# SPUR · Alles, was wir gemacht haben

Stand: 5. Dezember 2026 · Repository `SPUR - Gedaechtnis App` · letzter Commit `729f447`

Diese Datei fasst das ganze Projekt zusammen: die Vorgeschichte, die Recherche auf pixlpin,
die drei Richtungen, die Bildtests mit Gemini, alle Änderungen am Code und den Umbau-Plan
(vollständig im Anhang). Der Plan selbst liegt weiter in `docs/UMBAU-PLAN.md` und bleibt die
Quelle für den aktuellen Stand.

---

## 1. Vorgeschichte (September bis Oktober 2026)

SPUR ist eine Gedächtnistraining-App als PWA (React + Vite), aufgebaut wie Duolingo, mit dem
Raben **Miro** als Maskottchen. Man hört Gespräche oder liest Sachtexte und beantwortet danach
Fragen. Die Antworten werden mit Spaced Repetition wiederholt (Intervalle 1, 2, 4, 8, 16, 30, 60
Tage). Push auf `main` landet automatisch auf Vercel.

| Datum | Was dazukam |
|---|---|
| 23.09. | Grundgerüst: Pfad mit Knoten, Miro, Vorlesen mit edge-tts (eine Stimme pro Person), gemeinsame Welt (`world.json`), neue Übungstypen, App-Icons, Level aus 3 Teilen mit eigenen Geschichten |
| 03.10. | Zwischenfragen beim Hören, Kapitel „Zwei Meinungen“ mit Streitgesprächen, **Gemini-Vertonung**: ein ganzes Level pro Anfrage, danach an Pausen geschnitten und mit Whisper geprüft |
| 04.10. | Weitere Gemini-Stimmen, erledigte Level frei wiederholen, Hilfe „Stelle anhören“, Testlevel unter `/testlevel` |
| 17.10. | Gemini-Stimmen für weitere Level, Wiedersehen-Fragen, neuer Ablauf nach Runden |
| 18.10. | Duolingo-Look und Animationen nach Emil Kowalski, Farbwelt nach Miro (Rabenindigo `#5B4BE1` statt Duolingo-Grün), App-Icon in Rabenindigo |

**Grundsätze aus dieser Zeit**
- **Keine Bezahldienste.** SPUR ist privat; bezahlte Stimmen (ElevenLabs, OpenAI) wurden abgelehnt.
- **Gemini-TTS** (AI Studio, gratis) ersetzt edge-tts. Limit: 3 Anfragen pro Minute, 10 pro Tag.
  Deshalb ein ganzes Level pro Anfrage (Gesprächsmodus, max. 2 Stimmen), Schnitt an Pausen,
  Whisper (lokal, whisper-cpp) prüft jeden Abschnitt. `--cached` schneidet vorhandene Aufnahmen
  neu, ohne neue Anfrage.
- Stimmen-Erkenntnisse: Pulcherrima klingt männlich, Frau Heller = Despina.

---

## 2. Ausgangslage am 5. Dezember

Deine Vorgabe: Die App ist von Duolingo noch „Welten“ entfernt, in Usability, Workflow, Design,
UI und UX. Sie soll viel mehr Spaß machen, mehr Lerneffekt haben und mehr können als
„Geschichten verfolgen und Dinge erinnern“. Und: kein typischer KI-Look, sondern Orientierung an
echten Apps.

**Werkzeuge dafür**
- **Figma:** Datei mit allen 46 SPUR-Screens, gelesen über *Claude Talk to Figma*.
- **pixlpin.com:** Design-Bibliothek mit echten App-Screens
  (`https://pixlpin.com/designs/app/education?platform=mobile`), im internen Browser mit deinem
  Google-Account angemeldet.
- **Gemini im Browser** (gratis) für Bilder, von mir gesteuert, du angemeldet.

---

## 3. Recherche auf pixlpin

Rund **250 Screens** von sechs Apps angesehen: Brilliant, Duolingo (547 Screens in der
Bibliothek), Headway, Quizlet, Ahead und Gentler Streak. Für den Überblick habe ich Kontaktbögen
aus den Screens gebaut (ein kleines Skript im Browser, das die Bilder einer Seite nebeneinander
legt).

### Wo SPUR damals stand
- **Zu viel Text, zu wenig Bild.** Fast jeder Screen: Überschrift, grauer Hilfetext, Eingabefeld.
  Figuren waren Buchstaben-Kreise („E“, „S“). Zuhören hieß: zwei Kreise und ein Play-Knopf.
- **Ein einziger Weg.** Nur der Pfad, kein Zuhause, keine Spiele, keine Bibliothek, kein Ort für
  den eigenen Fortschritt.
- **Nur eine Übungsform.** Geschichten mit Fragen trainieren Aufmerksamkeit, lehren aber keine
  Technik, mit der man sich Dinge besser merkt.

### Was die echten Apps besser machen

| App | Muster, das für SPUR passt |
|---|---|
| **Duolingo Stories / Radio** | Fragen stehen mitten im Gespräch, direkt im Verlauf. Beim Radio ist die sprechende Figur groß und animiert, kein Text. |
| **Duolingo Adventures** | Gezeichnete Szene von oben (Restaurant, Bar), man geht hin und spricht Figuren an. |
| **Duolingo Games** | Eigener Bereich mit Minispielen, getrennt vom Pfad. |
| **Brilliant** | Erst erklären, dann selbst ausprobieren (Regler, Bausteine), dann die Frage. Große Kurs-Karten, ruhige weiße Fläche. |
| **Quizlet** | Ein Inhalt, viele Modi (Karten wischen, Match gegen die Uhr). „25 in Folge“ lässt den Balken aufleuchten. |
| **Headway** | Tagesmission als Sheet, 5-Tage-Challenges mit Trophäen, „Merken“-Knopf an jeder Erkenntnis. |
| **Ahead** | Radar mit den eigenen Fähigkeiten, Figuren zum Sammeln. |
| **Gentler Streak** | Pausentage zählen mit, warmer Monatsrückblick. |

### Später gezielt angesehene Duolingo-Muster (für die einzelnen Schritte)
- **Radio/Stories:** Szene oben, weißes Panel unten, X + Fortschrittsbalken mit Glanzstreifen,
  „N in Folge“, Herzen. Fragen im Panel, Szene bleibt sichtbar.
- **Zwischenfragen:** „Stimmt das?“ als große ✓/✗-Quadrate, Kacheln mit dicker Unterkante,
  „Wähle 2“. Knopf grau, dann grün „Prüfen“.
- **Feier-Screens („Achievements and Awards“):** ein Gedanke pro Screen, dann der nächste
  (Lektion geschafft → Streak → Punkte). Streak-Screen mit Sprechblase und Wochenpunkten.
- **Fragen nach dem Hören (R.1):** „Translate this sentence“ (Figur links mit Sprechblase),
  Wortbank mit grauen Lücken, „Complete the sentence“, Feedback-Leiste „Awesome!“ von unten,
  in Stories die eigene Antwort als Sprechblase und die Figur reagiert.

---

## 4. Drei Richtungen und die Entscheidung

Prototyp mit je drei Screens: `design-explorations/richtungen.html` (als HTML statt in Figma
gebaut; über Talk to Figma wäre jedes Rechteck ein eigener Aufruf gewesen).

| Richtung | Idee | Screens |
|---|---|---|
| **A · Miros Viertel** | Statt Pfad eine Nachbarschaft. Figuren warten an ihren Orten, Gespräche sind Szenen mit Fragen im Verlauf, alles über Menschen landet im Kontaktbuch. | A1 Viertel (Orte, „!“ für Wiedersehen) · A2 Szene (Figur spricht groß, Frage mittendrin) · A3 Kontaktbuch (unsichere Fakten verschwommen) |
| **B · Gedächtnis-Studio** | Lehrplan mit echten Techniken im Brilliant-Stil (Gedächtnispalast, Geschichtenmethode, Chunking, Major-System, Gesicht-Name), dazu Minispiele und Fähigkeiten-Radar. | B1 Heute · B2 Lektion Gedächtnispalast · B3 Spiele (Zahlen-Sprint, Gesichter, Einkaufsliste, Was fehlt?) |
| **C · Mein Gedächtnis** | Eigenes Leben merken: festhalten, Abendrückblick, eigene Fakten als Karten wischen. | C1 Festhalten · C2 Abendrückblick · C3 Wiederholen |

**Entscheidung: Richtung A „Miros Viertel“.** Begründung: Sie trainiert genau das, was man im
Alltag braucht, sich merken, was Menschen erzählt haben. Den Kern hat SPUR schon (Figuren,
Stimmen, Wiedersehen-Fragen, Spaced Repetition). Techniken wie der Gedächtnispalast kommen in
einen eigenen Tab **Üben**, wie der Übungsbereich bei Duolingo. Optisch: Duolingo-Stil (flache,
kräftige Formen, dicke Knöpfe, helle Farben), aber eigene Figuren.

Erster Look-Versuch mit SVG-Formen gefiel dir nicht („realistischer, echte Visuals“). Daraus
entstand die Idee, Bilder mit Gemini zu erzeugen.

---

## 5. Bildgenerierung mit Gemini

### Warum Gemini (statt ChatGPT)
Größeres Gratis-Kontingent, und Gemini kann ein bestehendes Bild gezielt abändern („gleiche
Figur, jetzt lachend“). Genau das brauchen Mimiken.

### Die eigentliche Herausforderung
Bilder erzeugen ist leicht. Schwer ist, dass alle Bilder wie aus einem Guss aussehen und
dieselbe Figur in jedem Bild gleich bleibt. Lösung: Stilvorlage mitschicken, pro Figur ein
Steckbrief-Bild als Master, alle Mimiken im selben Chat aus dem neutralen Bild ableiten.

### Stiltest A / B / C
Miro als Vorlage hochgeladen (per Zwischenablage, weil der Datei-Dialog im Browser-Bereich nicht
bedienbar ist), dann dieselbe Szene mit Emre und Miro in drei Stilen (Gemini-Chat „Emre and Miro“):

| Stil | Eindruck |
|---|---|
| **A · 3D wie im Animationsfilm** | Am hochwertigsten und lebendigsten, Gegenlicht, weicher Hintergrund |
| **B · Gemalte Illustration** | Dieselbe Szene mit Pinselstruktur, ruhiger und erwachsener, am Handy weniger knackig |
| **C · Flach / App-Stil** | Kräftige, satte Farben, am nächsten an Duolingo |

Erkenntnis: Gemini hielt Emre und Miro über alle drei Bilder fast identisch (Gesicht, Hemd,
Pose). **Gewählt: Stil C „flach / App-Stil“.**

### Produktion von Emre und dem Flohmarkt
- Emre einzeln vor hellgrauem Hintergrund (`#EEEEEE`) als Steckbrief, dann 4 Mimiken:
  **neutral, spricht, freut, neugierig**. Jede Mimik vom neutralen Bild aus, nie von einer
  anderen Mimik (sonst driften Gesicht und Ausschnitt).
- Flohmarkt als **volle Szene**, dann im selben Chat **ohne Vordergrund** (Plattenkisten entfernt).
  So entstehen 3 Ebenen: hinten (Zelte), Figur (Emre), vorne (Kisten, freigestellt). Emre
  verschwindet glaubhaft hinter den Kisten.
- Format: Hochformat 3:4, Gemini liefert 896 × 1200 px. Kein Wasserzeichen in den Bildern.

### Technische Kniffe
- **Download:** Gemini blockiert direkte Downloads per Skript. Lösung: Bild auf eine Canvas
  zeichnen → PNG → Download-Link klicken. Pro Aufruf klappt nur ein Download.
- **Upload:** Gemini blockiert Abrufe von localhost. Vorlage per `osascript` in die
  Zwischenablage und mit Cmd+V einfügen.
- **Freistellen:** `scripts/cutout.swift` mit Apples Vision
  (`VNGenerateForegroundInstanceMaskRequest`), lokal und gratis. Stellt auch Kisten und Tisch
  aus der Szene frei.
- **„Ungewöhnlicher Traffic“ / CAPTCHA:** kam zweimal. CAPTCHAs löst immer du. Deshalb pro
  Sitzung nur wenige Figuren.

### Farbproblem und Lösung
Emres Shirt blinkte beim Sprechen. Ursache: Gemini färbt bei jeder Bearbeitung das ganze Bild
minimal um (Shirt 2–4 Farbstufen dunkler/blauer, Haut 3–5 Stufen). Lösung in
`scripts/portrait-harmonize.mjs`: Das **neutrale Bild ist der Master**, aus jeder Mimik wird nur
das Gesicht (weiche Ellipse) übernommen, der Hautton angeglichen, alle bekommen die
Freistell-Maske des Masters. Ergebnis: Farbabweichung am Shirt 0,00.

### Gewichte
| | vorher | nachher |
|---|---|---|
| Emre, 4 Mimiken | ~1,5 MB | 4 × 39 KB |
| Flohmarkt hinten + vorne | ~0,7 MB | 18 KB + 49 KB |
| **Summe** | **~2,2 MB** | **255 KB** |

Hochgerechnet: ~170 Bilder für alle Orte ≈ 4–5 MB, gut für offline am Handy.

### Stilbibel
`design-assets/STIL.md` enthält alles, um in Wochen ohne dieses Gespräch weiterzumachen:
Stil in einem Satz, Referenzbilder, gemessene Farbpalette, exakte Prompts für Figur, Mimiken
(inkl. „enttäuscht“ für später) und Orte, Download-Skript, Freistellen, Einpassen der Figur in
die Szene, typische Fehler. Kurzfassung des Figuren-Prompts:

```text
Create an image. The attached image shows the exact art style of my app: bold flat vector
illustration, clean geometric shapes, thick rounded forms, flat bright colors with one soft
shade per shape, no outlines. Use exactly this style, framing and size, but a different
person: <PERSON>, waist-up, facing the viewer, relaxed neutral friendly expression with mouth
closed ... plain flat light grey background (#EEEEEE) ... Portrait format 3:4. No text.
```

---

## 6. Prototypen (`design-explorations/`)

| Datei | Inhalt |
|---|---|
| `richtungen.html` | Die drei Richtungen A/B/C mit je drei Screens |
| `szene-emre.html` | Probeszene Flohmarkt: 3 Ebenen, Emre spricht mit echter Stimme, Mund im Takt, Zwischenfrage, Mimik |
| `fragen-r1.html` | R.1: Fragen nach dem Hören (Erinnern, Auswählen, Reihenfolge, Wiedersehen, Ergebnis-Leiste) |

Regel: **Prototyp vor App.** Alles Neue erst als HTML-Datei, du nickst ab, dann Einbau. Figma
nur für die Karte, weil Figma Ton, Lippen und Timing nicht zeigen kann.

---

## 7. Umgesetzte Änderungen am Code (5. Dezember)

### Phase 0 · Fundament
- **0.1** Prototypen, Assets und Freistell-Skript committet; Push → Vercel → Handy geprüft.
  Build-Stempel in den Einstellungen („Stand“ zeigt den neuesten Commit).
- **0.2** Stilbibel `design-assets/STIL.md`.
- **0.3** `npm run assets:scene` (`scripts/scene-assets.mjs`): Rohbilder → freigestellt →
  WebP (Figur 640 px ≤ 120 KB, Szene 896 px ≤ 200 KB), mit Farbangleich der Mimiken.
- **0.4** Orte und Porträts in `src/content/world.json` (11 Orte, 37 Bewohner), mit
  Content-Check und Tests. Regel: Ein Gespräch spielt am Ort seiner Hauptfigur.
- **0.5** Schalter „Neues Viertel (Beta)“ mit Liste der Orte (`src/screens/Viertel.jsx`).

### Phase 1 · Eine Szene in der echten App
- **1.1** `src/world/Scene.jsx`: drei Ebenen, leichte Parallaxe, Mimiken als gestapelte Bilder.
  Mundbewegung über `src/lib/lipsync.js`: Lautstärkekurve aus derselben MP3 vorab berechnet
  (nicht über WebAudio an der laufenden Wiedergabe, weil das auf iPhones stumm bleiben kann).
- **1.2** Hör-Lektion im Duolingo-Radio-Aufbau: Szene oben randlos, weißes Panel mit
  „Hör Emre und Sophie zu“, Play-Knopf, ein Punkt pro Satz. Zwischenfragen im Panel.
- **1.3** Neue Zwischenfragen-Typen: „Stimmt das?“ (✓/✗), eine Antwort wählen, „Wähle zwei“.
  Alle vier Flohmarkt-Zwischenfragen umgestellt.
- **1.4** Eigener Wiedersehen-Screen nach der Runde: Emre auf farbigem Kreis, „Morgen siehst
  du Emre wieder“, Wochenpunkte mit seinem Gesicht am Tag des Wiedersehens. Der Tag kommt aus der
  echten Wiederholungsplanung. Reihenfolge: Ergebnis → Wiedersehen → Streak → Tagesziel → Kapitel.
- **1.5** Handy-Vorbereitung: Miro als WebP (1,4 MB → 150 KB), Töne auf iOS beim ersten Tippen
  entsperrt, offline geprüft (664 Einträge im Cache, 31 MB, davon 633 Audios).
- **Viertel-Freischaltung:** Jeder Ort schaltet seine Gespräche selbst frei (vorläufig), weil
  der Flohmarkt sonst auf „Bald“ stand.
- **Nach deinem Handy-Test nachgebessert:**
  - Mehr Abstand zum Home-Balken bei Zwischenfragen.
  - Sophies Sprechblase nicht mehr vom Panel verdeckt.
  - Emre „sprang“ beim Sprechen um 2 px → weiches Wippen nach Lautstärke.
  - Mundbilder wechselten zu schnell → jedes Bild bleibt mindestens 120 ms stehen, Mund öffnet
    ab Lautstärke 0,3 und schließt unter 0,2. Gilt für alle künftigen Figuren.

### Phase 1½ · R.1 Fragen nach dem Hören
Prototyp `fragen-r1.html`, von dir angepasst (keine Nummern auf den Kacheln, kurzes Gleiten der
Karten, grüner Kreis mit weißem Haken) und dann eingebaut:
- **Figur fragt:** Die Frage steht in einer Sprechblase, in den Worten der Figur (neues
  Content-Feld `ask`). Emre mit Porträt-Ausschnitt, Sophie mit Initialen-Kreis, ohne `ask` fragt
  Miro. Die Figur freut sich bei richtig und schaut neugierig bei falsch.
- **Freitext** bleibt (Erinnern ist das Training). Bei Zahlen kommt die Zahlentastatur.
- **Auswahl** als große 2×2-Kacheln, lange Antworten untereinander.
- **Reihenfolge** als Wortbank mit grauen Lücken, Karten gleiten in 220 ms an ihren Platz.
- **Wiedersehen** als Chat mit Flohmarkt-Szene und Schild „Eine Woche später“; nach deiner Frage
  Tipp-Punkte, dann antwortet die Figur (neues Content-Feld `reply`).
- **Ergebnis-Leiste** fährt von unten über die beantwortete Frage: gefüllter Kreis (grün ✓,
  gelb –, rot ✕), „Richtig war“, Zitat aus dem Gespräch, wann die Frage wiederkommt. Die Frage
  rollt hoch, damit die eigene Antwort sichtbar bleibt.
- Testlevel hat ein neues Level „Figuren fragen“ (Flohmarkt Teil 2 und 3).

### Prüfung
- 31 Tests grün, Content-Check ok, Build ohne Fehler.
- Jede Änderung im Handyformat im Browser durchgespielt; Phase 1 auch am echten Handy.

---

## 8. Wichtige Entscheidungen

| Datum | Entscheidung |
|---|---|
| 05.12. | Richtung A „Miros Viertel“, Übungen in eigenem Tab |
| 05.12. | Bildstil C „flach / App-Stil“, Bilder per Gemini, Freistellen per Apple Vision |
| 05.12. | Szenen in 3 Ebenen, Mimiken als gestapelte Bilder, Mund nach Lautstärke des echten Audios |
| 05.12. | Übungen im Stil von Duolingo Radio/Stories: Fragen mitten im Gespräch, Feedback-Leiste von unten |
| 05.12. | Jeder Ort schaltet seine Gespräche selbst frei (vorläufig, bis 2.4) |
| 05.12. | Mundbilder mindestens 120 ms, Schwellen 0,3 / 0,2 |
| 05.12. | Freitext bleibt; die Figur stellt die Frage in eigenen Worten (`ask`) |
| immer | Keine Bezahldienste; CAPTCHAs löst du; vor UI-Entscheidungen echte Apps auf pixlpin ansehen |

---

## 9. Wie es weitergeht

- **Nächster Schritt:** R.2 Feier-Screens (Abschluss, Tagesziel, Streak, Kapitel geschafft):
  pixlpin → Prototyp → abnicken → einbauen.
- Danach R.3–R.6, dann Phase 2 (die Karte), Phase 3 (alle Orte und Menschen, ~170 Bilder in
  ~7 Gemini-Sitzungen), Phase 4 (Wiedersehen in der Szene, Kontaktbuch), Phase 5 (Üben-Tab),
  Phase 6 (Feinschliff, alte Oberfläche weg).
- **Offen:** Flugmodus-Test am Handy; die installierte Handy-Adresse im Plan eintragen.
- **Neue Sitzung starten:** „Lies docs/UMBAU-PLAN.md und mach den nächsten offenen Schritt.“

---

# Anhang · Der vollständige Umbau-Plan

*(Kopie von `docs/UMBAU-PLAN.md`, Stand 5. Dezember 2026)*

## SPUR-Umbau: „Miros Viertel“

Dieser Plan ist das Gedächtnis des Projekts. Wer weitermacht (du oder Claude), liest **zuerst
„Stand“**, dann den nächsten offenen Schritt. Nach jeder Sitzung werden „Stand“ und die Häkchen
aktualisiert und committet.

> **Neue Sitzung starten:** „Lies docs/UMBAU-PLAN.md und mach den nächsten offenen Schritt.“

---

### Stand

- **Zuletzt:** 2026-12-05. **Phase 0 und Phase 1 fertig** (Flohmarkt am Handy gespielt).
  Phase 1 im Überblick: Hör-Lektion an Orten mit
  Bildern (bisher Flohmarkt) im Duolingo-Radio-Aufbau: Szene oben randlos (`src/world/Scene.jsx`,
  Mund zur echten Aufnahme über `src/lib/lipsync.js`), weißes Panel darunter mit „Hör Emre und
  Sophie zu“, Play-Knopf und einem Punkt pro Satz. Zwischenfragen erscheinen im Panel statt im
  Sheet; die Szene bleibt sichtbar, Emre schaut neugierig und grinst bei richtiger Antwort.
  Plan um **Phase 1½ (Redesign aller übrigen Screens)** ergänzt. Testen: `/testlevel` im
  Dev-Server, erstes Level ist der Flohmarkt.
  Emres Mimiken farblich angeglichen (Shirt blinkte beim Sprechen); das Asset-Skript macht
  das jetzt für jede Figur automatisch.
  Zwischenfragen gibt es jetzt als Kacheln: „Stimmt das?“ (✓/✗), eine Antwort wählen und
  „Wähle zwei“. Alle vier Flohmarkt-Zwischenfragen sind umgestellt; andere Kapitel nutzen
  weiter Freitext, bis sie in Phase 3 neu geschrieben werden.
  Nach einer Runde mit Emre kommt ein eigener Wiedersehen-Screen: Emre mit Sprechblase,
  „Morgen siehst du Emre wieder“, die Woche als Punkte mit seinem Gesicht am Tag des
  Wiedersehens. Der Tag kommt aus der echten Wiederholungsplanung.
  1.5: Miro als WebP, Töne auf iOS entsperrt, offline geprüft. Nach dem Handy-Test
  nachgebessert: Abstand zum Home-Balken bei Zwischenfragen, Sophies Blase über dem Panel,
  Emre wippt weich, Mundbilder bleiben mindestens 120 ms stehen.
  **R.1 fertig** (Prototyp `design-explorations/fragen-r1.html`): Die Fragen nach dem Hören
  stellt jetzt eine Figur in einer Sprechblase (Emre mit Porträt, Sophie mit Initialen, sonst
  Miro). Auswahl als 2×2-Kacheln, Reihenfolge als Wortbank mit Lücken (Karten gleiten an ihren
  Platz), Wiedersehen als Chat mit Szene, Figur antwortet. Ergebnis als Leiste von unten über
  der beantworteten Frage (Kreis mit weißem Zeichen); die Frage rollt hoch, damit die eigene
  Antwort sichtbar bleibt. Neue Content-Felder `ask` und `reply` (bisher nur am Flohmarkt).
  Testen: `/testlevel` → „Alles fällig“ → zweites Level „Figuren fragen“ (Flohmarkt Teil 2+3).
- **Nächster Schritt:** R.2 Feier-Screens (Phase 1½). Ablauf wie bei R.1: Duolingo-Screens auf
  pixlpin → HTML-Prototyp → abnicken → einbauen.
- **Offen/blockiert:**
  - Welche Adresse am Handy installiert ist, hier eintragen: `____`
  - Freischaltung im Viertel ist vorläufig: Jeder Ort schaltet seine Gespräche selbst der Reihe
    nach frei, alle Kapitel zählen, egal welches Training eingestellt ist (`perPlace` in
    `placesWithNodes`). Vorher stand der Flohmarkt auf „Bald“, weil „Querbeet“ im Pfad ganz
    hinten hängt und erst nach allen Zuhören-Kapiteln drankäme. Endgültige Regel in 2.4.

---

### Das Ziel in einem Absatz

SPUR wird eine Nachbarschaft. Auf einer illustrierten Karte („Miros Viertel“) wohnen Menschen.
Du gehst zu ihnen hin, hörst ihnen zu (Szene mit Ebenen, Figur spricht, Fragen mittendrin wie
bei Duolingo Radio) und triffst sie Tage später wieder: Weißt du noch, was sie erzählt haben?
Techniken (Gedächtnispalast, Namen und Gesichter, Zahlen, Texte lesen) liegen im Tab **Üben**.
Die Lern-Logik (Intervalle, Herzen, Federn, Wiedersehen, Zwischenfragen) bleibt, sie bekommt
nur eine neue Hülle.

### Grundregeln

1. **Die App bleibt immer spielbar.** Wir bauen nicht in einem Monsterzweig, sondern auf `main`
   hinter einem Schalter („Neues Viertel (Beta)“ in den Einstellungen). Jeder Push ist am Handy
   testbar, die alte App läuft daneben weiter, bis die neue alles kann.
2. **Erst ein Ort komplett, dann die Breite.** Flohmarkt mit Emre und Sophie wird zuerst echt
   (Scheibe von oben bis unten: Karte → Szene → Fragen → Wiedersehen). Erst dann kommen die
   anderen Orte dazu.
3. **Assets pro Ort, nicht alle vorab.** Zuerst die Stilbibel (damit alles gleich aussieht),
   dann je Ort die Bilder. Gemini hat Tageslimits und Stile driften; was wir auf Vorrat
   erzeugen, passt später oft nicht mehr.
4. **Der Prototyp ist die Vorlage, nicht Figma.** Ein HTML-Prototyp zeigt Ton, Lippen,
   Animation und Timing; Figma kann das nicht. Figma nur für die Karte (Komposition, wo welcher
   Ort liegt) und als Übersicht der Screens, wenn wir eine brauchen.
5. **Kosten: null.** Bilder per Gemini (Browser, Gratis), Stimmen per Gemini-TTS (10 Anfragen
   am Tag), Freistellen per Apple Vision lokal. Keine Bezahldienste.
6. **Jeder Schritt passt in eine Sitzung** und hat ein „Fertig, wenn …“. Was nicht fertig wird,
   wird hier als offen notiert.

---

### Phase 0 · Fundament (1–2 Sitzungen)

- [x] **0.1 Aufräumen und sichern.** Prototypen, Assets und `scripts/cutout.swift` committen.
  Prüfen, dass Push auf `main` automatisch auf Vercel landet und die App am Handy (als PWA
  installiert) die neue Version zieht. *Fertig, wenn* eine sichtbare Mini-Änderung nach dem
  Push am Handy erscheint.
- [x] **0.2 Stilbibel** `design-assets/STIL.md`: die exakten Gemini-Prompts für Figuren
  (Stil C, flach/App-Stil), Orte, Mimik-Varianten (neutral, spricht, freut, neugierig),
  Bildgrößen, Hintergrund für sauberes Freistellen, Farbpalette. Dazu der Ablauf
  „Bild → Download → `swift scripts/cutout.swift` → WebP“ als Schritt-für-Schritt. *Fertig,
  wenn* jemand ohne dieses Gespräch eine neue Figur im gleichen Stil erzeugen kann.
- [x] **0.3 Asset-Skript** `npm run assets:scene`: nimmt Rohbilder aus `design-assets/raw/`,
  stellt frei, verkleinert und schreibt WebP nach `public/assets/` (Figur ≤ 120 KB, Szene
  ≤ 200 KB). `sharp` ist schon da. *Fertig, wenn* Emre und Flohmarkt als WebP vorliegen und
  zusammen unter 1 MB wiegen.
- [x] **0.4 Datenformat für Orte und Szenen** in `src/content/world.json`. Die vorhandene
  Liste `locations` wurde erweitert, nicht ersetzt. Orte mit `people` sind Orte der Karte, die
  übrigen werden in Gesprächen nur erwähnt (`worldRefs`):

  ```json
  { "id": "flohmarkt", "name": "Flohmarkt im Park", "people": ["emre", "sophie"],
    "scene": { "back": "scenes/flohmarkt-hinten.webp", "front": "scenes/flohmarkt-vorne.webp",
               "stand": { "x": 0.5, "y": 0.275, "w": 0.71 } } }
  ```

  Regel: **Ein Gespräch spielt am Ort seiner Hauptfigur** (`characterId`). Figuren mit Bildern
  bekommen `"portrait": ["neutral", "spricht", "freut", "neugierig"]`; die Dateien liegen nach
  Konvention unter `public/assets/people/<id>/<id>-<mimik>.webp`. `stand` ist die Position der
  Figur in der Szene: x = Mitte und w = Breite relativ zur Bildbreite, y = Oberkante relativ zur
  Bildhöhe. Die Kartenposition (`map`) kommt erst in Phase 2. Der Content-Check meldet
  Hauptfiguren ohne Ort, Figuren an zwei Orten und fehlende Bilder.
- [x] **0.5 Schalter „Neues Viertel (Beta)“** in den Einstellungen; an: Startseite ist die neue
  Welt (vorerst Liste der Orte, `src/screens/Viertel.jsx`), aus: alles wie bisher. Die Zuordnung
  Level → Ort macht `placesWithNodes` in `src/engine/world.js`.

### Phase 1 · Eine Szene in der echten App (2–3 Sitzungen) → erstes Spielen am Handy

- [x] **1.1 `Scene`-Komponente** (`src/world/Scene.jsx`): drei Ebenen, leichte Parallaxe,
  Figur mit Mimik-Wechsel, Mundbewegung über die Lautstärke des echten Audios, Sprechblasen.
  Übernommen aus dem Prototyp. *Fertig, wenn* Emre in der App hinter den Kisten steht und spricht.
- [x] **1.2 Radio-Lektion**: in `ListenOnly` (`src/screens/Lesson.jsx`) statt eigener Datei, damit
  Wiedergabe, Zwischenfragen und Engine unverändert bleiben. Orte mit `scene` bekommen den
  Radio-Aufbau (Klassen `.radio*` in `app.css`), alle anderen den bisherigen Screen. Die
  Zwischenfrage ist noch Freitext; Kacheln und neue Fragetypen kommen in 1.3, der Look der
  Fragen nach dem Hören in R.1.
- [x] **1.3 Fragetypen ergänzen**, die es im Inhalt noch nicht gibt: „Stimmt das?“ und
  „Wähle 2“ als Felder im Kapitel-JSON, Content-Check erweitern.
  *Erledigt:* `popQuiz` kennt drei Formen (Schema in `src/engine/content.js`, Prüfung
  `popQuizError`, Tests in `content.test.js`): `type: "true_false"` mit `statement`/`correct`,
  `type: "choice"` mit `options`/`correct` (ab 2 richtigen erscheint „Wähle zwei“), ohne
  `type` wie bisher Freitext. Bewertung wie bei den Fragen nach dem Hören: ein falsches
  Kärtchen zählt als falsch. Antwortreihenfolge pro Frage fest gemischt.
- [x] **1.4 Abschluss-Screen** mit Miro, Federn, Genauigkeit, „In einer Woche triffst du Emre
  wieder“. Vorhandene `Celebrations.jsx` anpassen.
  *Erledigt:* Miro, Federn, Genauigkeit und Zeit gab es schon (`SessionEnd`, Duolingo-Aufbau).
  Neu ist ein eigener Screen danach (`Reunion`), weil Duolingo pro Screen nur einen Gedanken
  zeigt (Vorlage: pixlpin, Duolingo „Achievements and Awards“: Streak-Screen mit Sprechblase
  und Wochenpunkten, Freundes-Karte mit Porträt). Reihenfolge: Ergebnis → Wiedersehen →
  Streak → Tagesziel → Kapitel. Er erscheint nur, wenn eine Figur der Runde ein Porträt hat
  (bisher Emre). Der Tag ist die früheste Fälligkeit des Gesprächs (`reunionOf` in
  `world.js`, Text `reunionWhen` in `format.js`); ab 7 Tagen fallen die Wochenpunkte weg.
- [x] **1.5 Push und am Handy spielen.** Bildgewichte, Audio-Start auf iOS (erster Tap
  entsperrt Ton), Ladezeit prüfen. *Fertig, wenn* du die Szene unterwegs ohne WLAN spielen
  kannst (Offline-Cache).
  *Am Rechner erledigt:* Miro-Bilder als WebP (1,4 MB → 150 KB, Originale in
  `design-assets/mascot/`, `npm run assets` schreibt jetzt WebP). Effekt-Töne werden bei der
  ersten Berührung entsperrt (`sound.js`). Produktions-Build offline geprüft (Server gestoppt,
  neu geladen): App, Szene, Emre, Miro und Audio kommen aus dem Cache, Safari-Teilanfragen
  liefern 206, die Mundbewegung kann die Dateien dekodieren. Offline-Cache: 664 Einträge,
  31 MB, davon 633 Audios. Vorschau des Builds: `spur-build` in `.claude/launch.json`.
  *Am Handy:* gespielt und für gut befunden (2026-12-05). Den Flugmodus-Test einmal
  nebenbei machen; am Rechner lief er schon.
  - [x] Einstellungen → ganz unten: „Stand“ zeigt den neuesten Commit
  - [x] Schalter „Neues Viertel (Beta)“ an, Flohmarkt steht auf „Weiter“ (Training egal)
  - [x] Flohmarkt: Play antippen → Ton kommt, Emre bewegt den Mund passend
  - [x] Zwischenfragen: ✓/✗ und Kacheln reagieren, Töne bei richtig/falsch hörbar
  - [x] Am Ende: Ergebnis → „Morgen siehst du Emre wieder“
  - [ ] Flugmodus an, App neu öffnen, Flohmarkt nochmal hören: alles da

### Phase 1½ · Redesign aller übrigen Screens im neuen Look (4–6 Sitzungen)

Ziel: Nach dieser Phase sieht **kein** Screen mehr aus wie die alte App. Maßstab ist der
Prototyp `design-explorations/szene-emre.html` (Duolingo-Look: große Illustration oben, weißes
Panel, dicke Kacheln, Feedback-Leiste von unten, Ton). Jede Gruppe läuft gleich ab:
**1. Duolingo/Headway-Screens auf pixlpin ansehen → 2. HTML-Prototyp in `design-explorations/`
→ 3. abnicken → 4. in die App einbauen → 5. am Handy prüfen.**

Welcher Screen wo erneuert wird:

| Screen (Datei) | Wird erneuert in |
|---|---|
| Zuhören-Lektion: Hören + Zwischenfragen (`Lesson.jsx`) | Phase 1 (1.1–1.4) |
| Fragen nach dem Hören: Freitext, Auswahl, Reihenfolge, Feedback (`Lesson.jsx`) | R.1 |
| Abschluss, Tagesziel, Streak, ∞, Kapitel geschafft (`Celebrations.jsx`, `IntervalStep.jsx`) | R.2 |
| Herzen leer, Alles erledigt, Streak gerissen (`States.jsx`) | R.3 |
| Einstellungen, Kopfzeile mit Streak/Federn/Herzen (`Settings.jsx`, `PathHeader`) | R.4 |
| Begrüßung, Ladebildschirm (`Onboarding.jsx`, `Splash.jsx`) | R.5 |
| Startseite/Pfad (`Home.jsx`) | Phase 2 (Karte ersetzt sie) |
| Lesen-Lektion (`Lesson.jsx`, Lese-Teil) | Phase 5.1 |

- [x] **R.1 Fragen-Screens.** Figur fragt in einer Sprechblase und reagiert mit Mimik,
  Kacheln 2×2, Wortbank mit Lücken, Wiedersehen als Chat, Ergebnis-Leiste von unten.
  Freitext bleibt (siehe Logbuch). Übrige Kapitel bekommen `ask`/`reply` in Phase 3.
- [ ] **R.2 Feier-Screens.** Miro groß und animiert, Zahlen zählen hoch, ein Knopf, Ton.
- [ ] **R.3 Zustände.** Je ein Bild von Miro (müde, traurig, stolz) statt Text-Screens.
- [ ] **R.4 Einstellungen und Kopfzeile.** Duolingo-Profil-Look, große Schalter, Gruppen.
- [ ] **R.5 Begrüßung.** Miro führt in 3 Schritten ins Viertel, direkt ins erste Gespräch.
- [ ] **R.6 Durchgang am Handy.** Jeden Screen einmal öffnen und gegen den Prototyp halten.

### Phase 2 · Die Karte „Miros Viertel“ (2–3 Sitzungen)

- [ ] **2.1 Karte entwerfen**: Orte festlegen (Liste unten), grobe Anordnung in Figma oder als
  Skizze, dann eine große Karte per Gemini im Stil C (von schräg oben, ohne Text, Orte gut
  unterscheidbar). Lieber eine hohe Karte zum Scrollen als eine winzige.
- [ ] **2.2 `Map`-Screen**: Karte scrollbar, Orte als Tipp-Flächen, Köpfe der Personen auf der
  Karte, Zustände: neu (leuchtet), heute fällig (Ausrufezeichen wie bei Duolingo),
  erledigt, gesperrt (grau, mit Grund). Ein Tipp öffnet ein Sheet „Emre · Flohmarkt · 3 Teile“
  → Start.
- [ ] **2.3 Untere Navigation**: Viertel · Üben · Kontakte · Profil. Üben und Kontakte erst als
  leere Seiten mit „kommt bald“.
- [ ] **2.4 Freischaltung**: welche Orte am Anfang offen sind, wann neue dazukommen (z. B. ein
  neuer Ort alle 2–3 abgeschlossenen Gespräche). Logik in `engine/world.js`, mit Tests.

### Phase 3 · Alle Orte und Menschen (je Ort 1 Sitzung, verteilt über Wochen)

Pro Ort: 1. Hintergrund + Vordergrund erzeugen, 2. Personen in 4 Mimiken, 3. freistellen und
einsetzen, 4. Positionen (`stand`, Sprechblasen) einstellen, 5. am Handy spielen.

Vorschlag, welche vorhandenen Figuren wohin gehören (die Level und Stimmen gibt es schon):

| Ort (`id`) | Personen | Gespräche | Status |
|---|---|---|---|
| Flohmarkt im Park (`flohmarkt`) | Emre, Sophie | 3 | Szene ✓, Emre ✓, Sophie fehlt |
| Treppenhaus (`treppenhaus`) | Frau Berger | 6 | |
| Büro (`buero`) | Thomas, Sandra, Jana, Tobias, Kolja, Ida | 15 | |
| Café am Platz (`cafe`) | Mia, Paul, Aylin, Kim, Deniz, Carla, Jakob, Nele | 21 | |
| Bei Marta (`bei-marta`) | Marta, Ben, Yusuf | 3 | |
| Omas Garten (`omas-garten`) | Oma Ilse, Leon | 6 | |
| Gasthof Krone (`gasthof-krone`) | Tante Vera, Ole, Pia | 3 | |
| Schule (`schule`) | Frau Demir, Herr Lindqvist, Frau Petrović | 3 | |
| Autowerkstatt (`werkstatt`) | Meister Kowalski, Frau Heller, Azubi Timo | 3 | |
| Wohnungsbesichtigung (`neue-wohnung`) | Frau Sommer, Jonte, Lea | 3 | |
| Sportplatz (`sportplatz`) | Frau Albrecht, Herr Özdemir, Herr Kraus | 3 | |

Büro und Café sind groß. Gut möglich, dass sie in Phase 2 in zwei Szenen geteilt werden, z. B.
Büro und Kaffeeküche oder Café und Park.

Aufwand Bilder: 37 Personen × 4 Mimiken + 11 Orte × 2 Ebenen ≈ 170 Bilder. Bei ~20–30
brauchbaren Bildern pro Gemini-Sitzung sind das ~7 Sitzungen. Reihenfolge: zuerst die Orte, die
früh freigeschaltet werden. Orte mit vielen Personen: nicht alle gleichzeitig in der Szene,
sondern die, die im Gespräch vorkommen.

- [ ] 3.1 Flohmarkt fertig (Sophie ergänzen)
- [ ] 3.2 Treppenhaus
- [ ] 3.3 Büro
- [ ] 3.4 Café
- [ ] 3.5 Bei Marta
- [ ] 3.6 Omas Garten
- [ ] 3.7 Gasthof Krone
- [ ] 3.8 Schule
- [ ] 3.9 Autowerkstatt
- [ ] 3.10 Wohnungsbesichtigung
- [ ] 3.11 Sportplatz

### Phase 4 · Wiedersehen und Kontakte (2 Sitzungen)

- [ ] **4.1 Wiedersehen in der Szene**: Die Person steht wieder da, sagt „Hey, schön dich zu
  sehen!“, du wählst, worauf du sie ansprichst (die vorhandenen Wiedersehen-Fragen). Richtig →
  sie freut sich (Mimik „freut“), falsch → sie schaut enttäuscht (5. Mimik nötig).
- [ ] **4.2 Kontaktbuch**: jede getroffene Person mit Bild und dem, was du über sie weißt
  (füllt sich, wenn du Fragen richtig hast; vergessene Fakten verblassen, wenn eine
  Wiederholung fällig ist). Das ist die Belohnung, die man sammeln will.

### Phase 5 · Üben-Tab (3–4 Sitzungen)

- [ ] **5.1 Lesen** (die fünf Lese-Kapitel) zieht hierher um, mit eigenem Pfad.
- [ ] **5.2 Gedächtnispalast**: Miro führt durch einen Raum (ein Bild pro Station), du legst
  Dinge ab und holst sie später wieder.
- [ ] **5.3 Namen und Gesichter**: nutzt die Porträts, die wir ohnehin erzeugen.
- [ ] **5.4 Zahlen und Listen** (kurze Runden, Bestzeit).
- [ ] **5.5 Tägliche Wiederholung**: „Fällig heute“ oben im Üben-Tab.

### Phase 6 · Feinschliff und Abschied von der alten Oberfläche (2 Sitzungen)

- [ ] 6.2 Töne, Vibration, Übergänge (Emil-Kowalski-Regeln wie bisher).
- [ ] 6.3 Gewicht und Tempo: Bilder lazy laden, nur Orte in der Nähe vorab cachen.
- [ ] 6.4 Schalter entfernen, alte Startseite/Pfad löschen, README neu schreiben.

---

### Wie wir arbeiten (damit es nach Wochen noch klappt)

- **Eine Sitzung = ein Schritt.** Am Anfang: diesen Plan lesen. Am Ende: Häkchen setzen,
  „Stand“ aktualisieren (Datum, nächster Schritt, Offenes), committen und pushen.
- **Neue Ideen** kommen nicht sofort in den Code, sondern unten in „Ideen-Parkplatz“.
- **Entscheidungen** mit Datum ins „Entscheidungs-Logbuch“, damit wir sie nicht neu diskutieren.
- **Prototyp vor App** bei allem, was neu aussieht (wie die Flohmarkt-Szene): erst eine HTML-
  Datei in `design-explorations/`, abnicken, dann einbauen.
- **Rohbilder** bleiben in `design-assets/raw/` (Originale, für spätere Änderungen), in die App
  kommen nur verkleinerte WebP-Dateien.

### Entscheidungs-Logbuch

- 2026-12-05 · Richtung A „Miros Viertel“ (Karte mit Personen), Übungen in eigenem Tab.
- 2026-12-05 · Bildstil C „flach / App-Stil“, Bilder per Gemini, freigestellt per Apple Vision.
- 2026-12-05 · Szenen in 3 Ebenen (hinten, Figur, vorne), Mimiken als gestapelte Bilder,
  Mund nach Lautstärke des echten Audios.
- 2026-12-05 · Übungen im Stil von Duolingo Radio/Stories: Fragen mitten im Gespräch,
  Feedback-Leiste von unten, Herzen, Serie.
- 2026-12-05 · Im Viertel schaltet jeder Ort seine Gespräche selbst frei (vorläufig, bis 2.4).
- 2026-12-05 · Mundbilder: mindestens 120 ms stehen lassen, öffnen ab Lautstärke 0,3, schließen
  unter 0,2 (`MOUTH_HOLD_MS` in `Scene.jsx`). Schnellerer Wechsel wirkte hektisch. Gilt für
  alle künftigen Figuren.
- 2026-12-05 · Fragen nach dem Hören: Freitext bleibt (Erinnern ist das Training), aber die
  Figur stellt die Frage in eigenen Worten (`ask` in der Übung). Ohne `ask` fragt Miro.
  Zahlen-Antworten öffnen die Zahlentastatur.

### Ideen-Parkplatz

- Tageszeit auf der Karte (morgens/abends andere Beleuchtung)
- Personen erwähnen einander („Sophie hat mir erzählt …“) als Querverbindungen
- Miro als Begleiter in jeder Szene (sitzt auf einer Kiste, reagiert)
