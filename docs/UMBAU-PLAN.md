# SPUR-Umbau: „Miros Viertel“

Dieser Plan ist das Gedächtnis des Projekts. Wer weitermacht (du oder Claude), liest **zuerst
„Stand“**, dann den nächsten offenen Schritt. Nach jeder Sitzung werden „Stand“ und die Häkchen
aktualisiert und committet.

> **Neue Sitzung starten:** „Lies docs/UMBAU-PLAN.md und mach den nächsten offenen Schritt.“

---

## Stand

- **2027-01-02: Masterplan Phase 4, erster Teil.** Logik für Lebensstränge, Pausen und Rückfragen
  (`engine/leben.js`, `engine/rueckfrage.js`) mit Tests, Testgeschichte `src/dev/leben-test.json`. In der App
  ist davon noch nichts zu sehen. Figma Reihe 11 („Zeit 1–11“) und Emres grober Verlauf
  (`docs/figuren/emre.md`) warten auf Manuels OK. Nächster Schritt danach: Screens bauen,
  Zeitmaschine ins Testlevel, dann Emres Inhalt und Stimmen.
- **2027-01-01, nachts: Masterplan Phase 3 fertig.** Verschlüsselte Sicherung mit Code
  (`engine/backup.js`, `engine/vault.js`, `lib/backup.js`, `api/backup.js`) und Datei zum Speichern
  und Laden (`screens/Backup.jsx`). Im Browser getestet: alles gelöscht, Code eingegeben, Stand
  identisch. Am Handy noch offen: Sicherung einschalten (Profil → „Sicherung“) und Code notieren.
  Nächster Schritt: Phase 4 (Zeit und Wiedersehen, Probelauf mit Emre).
- **2027-01-01, abends: Masterplan Phase 2 fertig.** Merksachen statt Fragen (`facts.js`, Inhalte in
  `src/content/facts/`), Tagesplan mit höchstens 8 Fragen (`plan.js`), 9 Abstände bis 240 Tage
  (`srs.js`), alle 102 Gespräche und Texte aufgestockt, Simulator (`npm run simulate`).
  In gemischten Runden steht über der Frage, um wen es geht; den Zwischenscreen „Prüfen wir …“
  gibt es nur noch ab drei Fragen zu einer Geschichte. Testen: `/testlevel` → „Alle Frageformen“.
  Nächster Schritt: Phase 3 (Sicherung).
- **2027-01-01, später: Masterplan Phase 1 gebaut.** Antworten mischen sich bei jedem Auftritt
  (`shuffle.js`, `lib/order.js`), Herzen sind weg, Meilensteine bringen 50 Federn und einen Ruhetag,
  Leon ist dein Cousin, Name unter Menü → „Dein Name“ (`name.js`), Push mit Nachholen und
  Zeiten nach deinem Rhythmus (`rhythm.js`, `nudge.js`). QStash (Gratis-Tarif, Frankfurt) ist
  mit dem Projekt verbunden, GitHub bleibt Reserve. Nächster Schritt: Phase 2.
- **2027-01-01: Neue Richtung in [MASTERPLAN.md](MASTERPLAN.md)** (Fragensystem, Zeit und
  Wiedersehen, Freundschaft, Push). Der gilt vor diesem Plan; hier bleiben Logbuch, Bilder und
  Steckbriefe. Ersetzt: 4.1, 4.2, 5.1, 5.5. Zurückgestellt: 5.2, 5.3, 5.4.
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
  **2026-12-06: Neues Konzept in Figma.** Alle geplanten Screens (34) stehen in Figma auf der
  Seite „✨ Neues Konzept“ (Datei „SPUR - App“), in 7 beschrifteten Reihen: Begrüßung, Viertel,
  Szene, Fragen, Feiern, Zustände, Tabs. Quelle ist `design-explorations/konzept.html`
  (`?s=<id>` zeigt einen Screen). Bilder links als „Bild-Vorlagen“, Miro als Komponenten-Instanz.
  Die Viertel-Karte (`public/assets/map/viertel-karte.webp`) ist mit Gemini erzeugt und hat noch
  Konturen, Feinschliff in 2.1.
- **Neuer Ablauf: Figma zuerst.** Manuel prüft und ändert die Screens in Figma; erst was dort
  abgenickt ist, wird eingebaut. Übertragung per „Claude Talk to Figma“-Plugin (kein
  Figma-Premium, also kein offizieller MCP).
- **2026-12-06, später:** Figma um Reihe 8 „Auffrischen“ (3 Screens, siehe 4.3) und Reihe 9
  „Die Welt wächst“ (Stufen Haus, Block, Viertel, Stadt; siehe 2.4) ergänzt. Animierter
  Feier-Prototyp `design-explorations/feiern-animiert.html` (`?s=s1…s4`) mit Miro aus Teilen
  (`public/assets/mascot/rig/miro-jubel-*.webp`): Flügel schlagen, Hüpfen, Blinzeln, Konfetti, Ton.
- **2026-12-06: Konzept abgenickt** (Figma Reihen 1–9 und animierter Prototyp). Ab jetzt
  wird nach Plan gebaut.
- **R.2 eingebaut:** Miro als animierter Vogel aus Teilen (`src/world/MiroRig.jsx`, CSS
  `.miro-rig` in `app.css`), Konfetti und Vibration (`src/lib/fx.jsx`), neue Jingles
  `streak`, `world`, `tick` (`sound.js`). Umgebaut in `Celebrations.jsx`: Runde geschafft
  (Strahlen, Lichthof, Miro flattert und hüpft, Zahlen zählen hoch; ohne Party unter 60 %),
  Serie (orange, Flamme, Zahl rollt, heutiger Punkt füllt sich, Miro fliegt ein), Tagesziel
  (Ring füllt sich, Miro schwebt darin, Kacheln Heute/Serie), Kapitel geschafft (Miro +
  Konfetti). Ansehen ohne Spielen: `/feiern` im Dev-Server (`src/dev/feiern.jsx`, `?s=runde|
  perfekt|zaeh|serie|woche|ziel|kapitel|unendlich`). „Welt wird größer“ kommt mit 2.4.
- **R.3 eingebaut** (`States.jsx`): Alles erledigt (Miro schläft groß, Zs steigen auf,
  Tagesziel-Plakette), Keine Herzen mehr (Miro schläft, leere Herzen, Karte „Wiederholen geht
  immer“, Knöpfe Wiederholen/Später), Serie gerissen (Miro enttäuscht, letzte 7 Tage mit ✓/✗,
  längste Serie bleibt, oranger Knopf „Neu anfangen“). Auch unter `/feiern` ansehbar
  (`?s=erledigt|herzen|gerissen`). Die Karten-Variante von „Alles erledigt“ (Figma Z1) kommt mit
  Phase 2.
- **R.4 eingebaut** (`Settings.jsx`): Das Einstellungs-Sheet heißt jetzt „Profil“ wie Figma T4:
  Miro-Kopf + „Du“, Übersicht als 2×2-Kacheln (Serie, Federn, längste Serie, Dinge gemerkt),
  Gruppen „Lernen“ und „App“ in umrandeten Kästen, Zurücksetzen eigener Kasten. Unterseiten
  (Tagesziel, Erinnerung, Training, Zurücksetzen) unverändert. Die Kopfzeile bleibt, bis die
  untere Navigation (2.3) kommt; dann wird das Profil ein eigener Tab. `/feiern?s=profil`.
- **R.5 eingebaut** (`Onboarding.jsx`, `Splash.jsx`) nach Figma B1–B5: Ladebildschirm mit
  Miro und „Gedächtnis fürs echte Leben“; Miro begrüßt (animiert, Sprechblase) → So geht’s
  (Zuhören, Erinnern, Wiedersehen) → Tagesziel in Minuten (2/5/10/15 Min. = 1/3/5/8 Karten)
  mit Erinnerungs-Schalter 19:30 → „Emre wartet schon“ mit Flohmarkt-Szene. „Zu Emre“ startet
  direkt das erste Gespräch (`openFirstTalk` in `App.jsx`), „Erst mal umschauen“ geht ins Viertel.
  Neue Nutzer haben das Viertel ab jetzt an; Training-Auswahl entfällt (Standard „Beides“, in
  den Einstellungen änderbar). Geprüft im Testlevel, Szenario „Onboarding“.
- **2.4 Logik eingebaut (vorgezogen):** `worldStages` in `engine/world.js` (+ Tests), Stufe
  je Ort in `world.json` (`"stage"`). Regel: nächste Stufe, wenn an jedem Ort der Stufe 2 Level
  (bzw. alle) geschafft sind; innerhalb der Stufe kommt der nächste Ort, wenn die davor voll
  sind; Orte mit Fortschritt bleiben immer offen (Wiedersehen nie gesperrt). Viertel zeigt
  Stufen-Leiste, „Noch N Level“ und „Später in deiner Welt“. Steigt die Stufe, kommt einmal die
  Feier „Deine Welt wird größer“ (`WorldGrows`, merkt sich `progress.worldStage`).
  `/feiern?s=viertel|welt`. **Vorläufige Stufen:** 1 Haus = Flohmarkt, Treppenhaus,
  Wohnungsbesichtigung (Flohmarkt nur, weil er als einziger Ort Bilder hat); 2 Block = Bei
  Marta, Café, Omas Garten; 3 Viertel = Büro, Schule, Werkstatt, Sportplatz; 4 Stadt = Gasthof
  Krone. Manuel: Zuordnung prüfen.
- **2.3 eingebaut** (`screens/Tabs.jsx`): Mit „Neues Viertel“ gibt es unten die Navigation
  Viertel · Üben · Kontakte · Profil. Üben: „Fällig heute“ (startet Wiederholungen) und
  Techniken als „kommt bald“. Kontakte: getroffene Leute mit Kopf, Ort, „x von y gemerkt“ und
  nächstem Wiedersehen (`contactsOf` in `engine/world.js` + Test), Fällige antippbar. Profil:
  dieselbe Seite wie das Sheet (`ProfileBody`), Unterseiten als Sheet. `/feiern?s=tabs&tab=…`.
- **4.3 eingebaut** (`screens/Refresh.jsx`, `pauseDays`/`recapsOf` in `engine/world.js` +
  Tests): Startet man nach ≥ 7 Tagen Pause Wiederholungen, kommt einmal am Tag „Schön, dass du
  wieder da bist!“ (Figma A1) und auf Wunsch „Was bisher geschah“ je Gespräch mit Szene und
  Miros Nacherzählung (A2). Texte im neuen Feld `recap` am Gespräch, bisher nur Flohmarkt (3);
  andere Gespräche bekommen einen Ersatztext (Figur, Ort, Titel). Testlevel: „Lange Pause“.
  Offen: Knopf „Geschichte nochmal hören“ nach falscher Antwort (A3), Miros Stimme für recap,
  recap-Texte für die übrigen 66 Gespräche (mit Phase 3 je Ort).
- **2.1 Weltkarte erledigt** (2026-12-06): Nach zwei Zwischenständen (Bänder, dann locker
  verstreut) hat Manuel sich für eine **kleine Stadt von oben** entschieden, Vorbild im Aufbau
  ist eine klassische Rollenspiel-Stadtkarte (nicht nachgebaut): Waldring rundherum,
  Straßenraster mit Zebrastreifen, Park mit Brunnen in der Mitte, dazwischen normale Häuser.
  Stufen = Stadtteile: unten Altbau, Neubau, Flohmarkt; Mitte Marta, Café am Park, Garten;
  oben Büro, Schule, Werkstatt, Sportplatz; am oberen Waldrand der Gasthof. Die Karte darf
  größer als der Bildschirm sein und wird in beide Richtungen gescrollt (Plan: etwa 1,5
  Bildschirme breit, öffnet beim nächsten fälligen Ort). Stil: gleiche Farbfamilie wie Figuren
  und Szenen, aber feine Konturen (Gemini zeichnet Stadtkarten von oben immer so; von Manuel
  akzeptiert, Karte ist eine eigene Ebene). Farben lokal kräftiger gemacht (Sättigung ×1,45,
  Helligkeit ×1,06, Kontrast ×1,06), Café-Schrift lokal entfernt, auf 2× hochgerechnet.
  Datei `public/assets/map/welt-karte.webp` (1792 × 2400, 230 KB), Original
  `design-assets/raw/map/stadt.png` (896 × 1200, `stadt-roh.png` ohne Farbanpassung). Jeder Ort
  hat in `world.json` `map: {x, y}` (Anteil an Breite/Höhe). Die Feier „Welt wächst“ nutzt die
  Karte bildschirmfüllend. Gemini-Chat: https://gemini.google.com/app/4adc6555e0201e76.
- **2.2 in Figma entworfen** (2026-12-06, Seite „✨ Neues Konzept“, Reihe 10): Stadtkarte 680×911
  (≈1,7 Bildschirme breit) startet am nächsten fälligen Ort; Köpfe an den `map`-Punkten mit
  Namensschild; Zustände fällig (gelber Ring + „!“), neu (Schein + „NEU“), erledigt (grüner
  Haken), offen, gesperrt (grauer Kreis mit Schloss im Nebel); Nebel über Stufe 3+4 mit Hinweis
  „Ab Stufe 3 · noch 4 Gespräche“; Knopf „Zum Flohmarkt“ beim Wegscrollen; Ort-Sheet und
  gesperrtes Sheet wie Viertel 2/3. Stufen-Chip entfällt auf der Karte.
- **Karte in Figma abgenickt** (2026-12-06), dazu: Köpfe in der Bildschirmmitte größer, am Rand
  bis 72 % kleiner; der nächste fällige Ort bleibt immer voll groß.
- **Bilder aller Figuren (Phase 3) gestartet** (Manuels Wunsch: erst alle Bilder, dann ist die App
  mit den heutigen Geschichten fertig). Fertig: Emre, **Sophie, Frau Berger** (je 4 Mimiken).
  Gemini erlaubt gratis nur ~10 Bilder am Tag → ~4 Figuren pro Tag. Offen: 34 Figuren, dann
  10 Szenen (je 2 Ebenen). Reihenfolge nach Stufen: Frau Sommer, Jonte, Lea; dann Café,
  Bei Marta, Omas Garten; dann Stufe 3 und 4. Personenbeschreibungen: Abschnitt „Figuren-Steckbriefe“.
- **2.2 gebaut** (2026-12-06): Viertel-Tab zeigt die Stadtkarte (`WorldMap` in
  `src/screens/Viertel.jsx`, Stile `.map-*` in `app.css`): scrollt in beide Richtungen (Karte
  1,74 × Bildschirmbreite), startet am nächsten fälligen/neuen Ort, Köpfe skalieren mit dem
  Abstand zur Mitte (72–110 %, Zielort fest 100 %), Zustände fällig/neu/offen/erledigt/gesperrt,
  Nebel über gesperrten Stufen mit „Ab Stufe N · noch X Level“, Knopf „Zum …“, Ort-Sheet mit
  Szene, Leuten, Fortschritt und Start. Die alte Ortsliste ist weg.
- **Szenen mit zwei Figuren:** Haben zwei Sprecher ein Porträt, stehen beide auf der Bühne
  (`scene.duo` in world.json, Flohmarkt: Emre links, Sophie rechts), jede mit eigenem Mund und
  eigener Blase. Orte ohne eigene Bilder zeigen die Figur vor einer schlichten warmen Fläche
  (`PLAIN` in `Scene.jsx`), sobald sie ein Porträt hat (Frau Berger im Treppenhaus).
- **Gemini 2026-12-07:** Nachts Frau Sommer und Jonte, am Tag Lea, Mia, Paul, Aylin, um 10 Uhr
  Kim, Deniz, Carla, Jakob (je 4 Mimiken, eingebaut) und die **Szenen Wohnungsbesichtigung**
  (Umzugskartons vorne) und **Café am Platz** (Theke vorne), beide mit `stand` und `duo`.
  **Nele** halb fertig: neutral, spricht, freut liegen in `design-assets/raw/nele/`, es fehlt
  `neugierig` (Prompt `__M.neugierig('Nele')` im selben Chat), dann `addp.sh nele`.
  Danach: Marta, Ben, Yusuf, Oma Ilse, Leon, Szene Treppenhaus, Bei Marta, Omas Garten.
  Merke: „olive skin“ macht Gemini grün, Hautton als Hex angeben; manchmal fehlt das Gesicht,
  daher „full friendly face like Sophie and Frau Sommer“ im Prompt. Vision stellt bei Szenen
  manchmal das Falsche frei (Pflanze statt Kartons): dann `python3 scripts/vorne-diff.py <ort>`
  (Vordergrund aus dem Unterschied voll/hinten) und `npm run assets:scene -- <ort> --force`.
  Ist das Browserfenster niedriger als 857 px, das Bild in Streifen abholen (oben 640×800 plus
  vier 160×57-Streifen rechts daneben, dann per ffmpeg zusammensetzen).
- **Gemini 2026-12-08:** Nele fertig, dazu Marta, Ben, Yusuf, Oma Ilse (je 4 Mimiken) und die
  **Szenen Bei Marta** (gedeckter Esstisch vorne) und **Omas Garten** (Hochbeet vorne). Beim
  Garten kam das Limit vor dem Bild ohne Hochbeet: Der Vordergrund ist dort über die Rasenfarbe
  freigestellt, als Hintergrund dient die volle Szene (das Hochbeet liegt deckungsgleich
  darüber). `vorne-diff.py` füllt jetzt jede Spalte ab der Oberkante nach unten, damit keine
  Figur durch Lücken im Tisch scheint. Stand: 18 Figuren mit Porträt, 5 Orte mit Szene.
- **Gemini 2026-12-09:** Leon, Thomas, Sandra (je 4 Mimiken), **Szene Treppenhaus** (Flur mit
  rundem Fenster, Holzgeländer vorne; Vordergrund ab der Geländer-Oberkante ganz deckend, Figur
  endet am Handlauf) und **Szene Büro** (Schreibtisch mit Laptop vorne). Beim Büro kam das Limit
  (16. Bild) vor dem Bild ohne Tisch: Vordergrund per Umriss des Tisches plus Farbabstand für
  Tasse und Pflanze, Hintergrund = volle Szene. Tests wählen Figur/Ort ohne Bild jetzt dynamisch.
  Stand: 21 Figuren mit Porträt, 7 Orte mit Szene.
  **Nächster Lauf:** Büro fertig (Jana, Tobias, Kolja, Ida), dann Schule, Werkstatt, Sportplatz,
  später Gasthof Krone; optional echtes `buero-hinten` und `omas-garten-hinten` nachholen.
- **Push 2026-12-09:** Web Push gebaut (`src/engine/nudge.js` mit Tests, `api/push/[action].js`,
  `src/lib/push.js`, Zeitplan `.github/workflows/push-tick.yml`). Bis 3×/Tag, nur ohne Üben,
  Back-off nach Pausen, Nachrichtenart lernt aus Öffnungen, optional Gemini-Umschreibung
  (`GEMINI_API_KEY` in Vercel). Einstellungen → Erinnerung: neuer Text + „Probe-Mitteilung“.
  Upstash Redis (Gratis, `upstash-kv-aquamarine-notebook`, iad1) ist mit dem Projekt verbunden.
  **Offen:** am Handy App öffnen und unter Einstellungen → Erinnerung „Probe-Mitteilung“ testen.
- **Nächster Schritt:** täglich Figuren in Gemini weiter (Chat „Emre and Miro“, Ablauf
  `design-assets/STIL.md` Schritt A2); parallel **2.2 bauen**. R.6 Durchgang am Handy offen.
- **Offen/blockiert:**
  - Welche Adresse am Handy installiert ist, hier eintragen: `____`
  - Freischaltung im Viertel ist vorläufig: Jeder Ort schaltet seine Gespräche selbst der Reihe
    nach frei, alle Kapitel zählen, egal welches Training eingestellt ist (`perPlace` in
    `placesWithNodes`). Vorher stand der Flohmarkt auf „Bald“, weil „Querbeet“ im Pfad ganz
    hinten hängt und erst nach allen Zuhören-Kapiteln drankäme. Endgültige Regel in 2.4.

---

## Links

- **Design-Referenzen (pixlpin, im internen Browser mit Google-Login):**
  - Übersicht Education: https://pixlpin.com/designs/app/education?platform=mobile
  - Duolingo: https://pixlpin.com/apps/duolingo-sk95
    (Feiern: `?type=achievements-and-awards`, `?type=acknowledgement-and-success&match=duolingo`)
  - Brilliant: https://pixlpin.com/apps/brilliant-8qam
  - Headway: https://pixlpin.com/apps/headway
  - Quizlet: https://pixlpin.com/apps/quizlet
  - Ahead: https://pixlpin.com/apps/ahead-wpr7
  - Gentler Streak: https://pixlpin.com/apps/gentler-streak
- **Gemini-Chat für Bilder („Emre and Miro“):** https://gemini.google.com/app/7f920f78b99a86be
  — Ablauf in `design-assets/STIL.md`.

## Das Ziel in einem Absatz

SPUR wird eine Nachbarschaft. Auf einer illustrierten Karte („Miros Viertel“) wohnen Menschen.
Du gehst zu ihnen hin, hörst ihnen zu (Szene mit Ebenen, Figur spricht, Fragen mittendrin wie
bei Duolingo Radio) und triffst sie Tage später wieder: Weißt du noch, was sie erzählt haben?
Techniken (Gedächtnispalast, Namen und Gesichter, Zahlen, Texte lesen) liegen im Tab **Üben**.
Die Lern-Logik (Intervalle, Herzen, Federn, Wiedersehen, Zwischenfragen) bleibt, sie bekommt
nur eine neue Hülle.

## Grundregeln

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

## Phase 0 · Fundament (1–2 Sitzungen)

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

## Phase 1 · Eine Szene in der echten App (2–3 Sitzungen) → erstes Spielen am Handy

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

## Phase 1½ · Redesign aller übrigen Screens im neuen Look (4–6 Sitzungen)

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
- [x] **R.2 Feier-Screens.** Drei Schichten: (1) Miro als animierter Vogel, aus Teilen
  (Körper, Flügel, Augen) im Code bewegt statt GIF: flattern, hüpfen, blinzeln; (2) der Screen:
  Zahlen zählen hoch, Flamme lodert auf, Konfetti, Karten springen nacheinander rein, Vibration;
  (3) kurzer Jingle. Prototyp: `design-explorations/feiern-animiert.html`.
  *Erledigt* (siehe Stand). Offen: die Feier „Deine Welt wird größer“ baut 2.4 aus dem
  Prototyp-Screen s4. Miro ist aus der Jubel-Pose geschnitten, Flügelkanten nicht perfekt;
  besser wäre später ein eigens in Teilen gezeichneter Miro.
- [x] **R.3 Zustände.** Je ein Bild von Miro (müde, traurig, stolz) statt Text-Screens.
- [x] **R.4 Einstellungen und Kopfzeile.** Duolingo-Profil-Look, große Schalter, Gruppen.
- [x] **R.5 Begrüßung.** Miro führt in 3 Schritten ins Viertel, direkt ins erste Gespräch.
- [ ] **R.6 Durchgang am Handy.** Jeden Screen einmal öffnen und gegen den Prototyp halten.

## Phase 2 · Die Karte „Miros Viertel“ (2–3 Sitzungen)

- [x] **2.1 Karte entwerfen**: Orte festlegen (Liste unten), grobe Anordnung in Figma oder als
  Skizze, dann eine große Karte per Gemini im Stil C (von schräg oben, ohne Text, Orte gut
  unterscheidbar). Lieber eine hohe Karte zum Scrollen als eine winzige.
- [x] **2.2 `Map`-Screen**: Karte scrollbar, Orte als Tipp-Flächen, Köpfe der Personen auf der
  Karte, Zustände: neu (leuchtet), heute fällig (Ausrufezeichen wie bei Duolingo),
  erledigt, gesperrt (grau, mit Grund). Ein Tipp öffnet ein Sheet „Emre · Flohmarkt · 3 Teile“
  → Start.
- [x] **2.3 Untere Navigation**: Viertel · Üben · Kontakte · Profil. Üben und Kontakte erst als
  leere Seiten mit „kommt bald“.
- [~] **2.4 Freischaltung in Stufen (die Welt wächst)** *(Logik, Liste und Feier fertig; Karten-Bilder je Stufe fehlen)*: Man startet klein und die Karte
  wächst mit: **Stufe 1 Wohnhaus** (Treppenhaus, Nachbarn) → **Stufe 2 Block** (Bäcker, Kiosk,
  Café) → **Stufe 3 Viertel** (Flohmarkt, Büro, Schule …) → **Stufe 4 Stadt**. Innerhalb einer
  Stufe kommt alle 2–3 Gespräche ein Ort dazu; ist eine Stufe voll, zoomt die Karte heraus
  (große Feier „Deine Welt wird größer“). Karten-Bilder pro Stufe erst zeichnen, wenn die
  vorige funktioniert. Logik in `engine/world.js`, mit Tests.

## Phase 3 · Alle Orte und Menschen (je Ort 1 Sitzung, verteilt über Wochen)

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

### Figuren-Steckbriefe (für den Gemini-Prompt, `<PERSON>`)

Kleidungsfarben je Ort verschieden, damit man die Leute auseinanderhält. Fertig = ✓.

- ✓ `sophie` Sophie, a woman around 28, light skin with a few freckles, auburn hair in a loose bun, simple round glasses, plain teal cardigan over a white t-shirt, dark jeans
- ✓ `frau-berger` Frau Berger, a woman around 68, light skin, short curly silver-grey hair, red-framed glasses, lilac blouse under a plain beige cardigan, grey trousers
- ✓ `frau-sommer` Frau Sommer, a real estate agent, woman around 45, light skin, sleek blonde chin-length bob, small pearl earrings, navy blazer over a white blouse, dark grey trousers
- ✓ `jonte` Jonte, a man around 25, light skin, messy dark blond hair, light stubble, plain mustard-yellow hoodie, light jeans
- ✓ `lea` Lea, a woman around 26, warm light tan skin (#E2B48C), long dark brown hair in a high ponytail, small gold hoop earrings, coral denim jacket over a plain white top
- ✓ `mia` Mia, a woman around 24, light skin, short pink-dyed pixie hair, small nose stud, oversized lime-green sweater
- ✓ `paul` Paul, a man around 32, light skin, short brown hair with a neat side part, thin metal glasses, light blue button-up shirt
- ✓ `aylin` Aylin, a woman around 27, warm olive skin, long wavy black hair, gold hoop earrings, red top under a denim jacket
- ✓ `kim` Kim, a woman around 23, East Asian, black bob with blunt bangs, oversized purple sweater
- ✓ `deniz` Deniz, a man around 35, warm tan skin, short black hair, full neat black beard, forest-green henley shirt
- ✓ `carla` Carla, a woman around 30, medium brown skin, big curly dark brown hair with a yellow headband, plain orange top
- ✓ `jakob` Jakob, a man around 27, light skin, short ginger hair, freckles, open red flannel shirt over a white t-shirt
- ✓ `nele` Nele, a woman around 34, light skin, straight shoulder-length light brown hair, soft beige turtleneck sweater
- ✓ `marta` Marta, a woman around 38, light skin, dark brown hair in a side braid, rosy cheeks, dusty-rose sweater
- ✓ `ben` Ben, a man around 30, dark brown skin, short black curly hair, bright cobalt-blue t-shirt
- ✓ `yusuf` Yusuf, a man around 40, medium brown skin, short black hair greying at the temples, trimmed beard, grey quarter-zip sweater
- ✓ `oma-ilse` Oma Ilse, a woman around 78, light skin, white hair in a bun, rosy cheeks, gentle smile lines, green gardening apron over a pale yellow blouse
- ✓ `leon` Leon, a boy around 16, light skin, tousled light brown hair, plain black hoodie
- ✓ `thomas` Thomas, a man around 50, light skin, short grey hair and receding hairline, rectangular glasses, beige shirt with a brown tie
- ✓ `sandra` Sandra, a woman around 42, light skin, brown hair in a messy clip, slightly tired eyes, slate-grey cardigan over a white blouse
- `jana` Jana, a team lead, woman around 45, dark brown skin, short natural black hair, statement earrings, emerald-green blazer
- `tobias` Tobias, a man around 35, light skin, short dark hair, clean-shaven, plain navy polo shirt
- `kolja` Kolja, a man around 33, light skin, longer blond hair in a small bun, cream knit sweater
- `ida` Ida, a woman around 29, light skin, long straight black hair, black turtleneck, thin gold necklace
- `frau-demir` Frau Demir, a teacher, woman around 40, olive skin, shoulder-length dark hair, glasses, teal blouse
- `herr-lindqvist` Herr Lindqvist, a father, man around 45, light skin, thin light blond hair, short blond beard, grey zip fleece
- `frau-petrovic` Frau Petrović, a mother, woman around 38, light skin, dark brown wavy hair, mustard-yellow knitted sweater
- `meister-kowalski` Meister Kowalski, a car mechanic master, man around 58, light skin, grey crew cut, bushy grey moustache, dark blue work overalls
- `frau-heller` Frau Heller, a customer, woman around 50, light skin, short auburn hair, sunglasses pushed up on her head, red trench coat
- `azubi-timo` Timo, an apprentice mechanic, young man around 18, light skin, short brown hair, small grease smudge on one cheek, grey work overalls with orange details
- `frau-albrecht` Frau Albrecht, a sports club chairwoman, woman around 55, light skin, short grey-blonde hair, navy sports jacket, whistle on a lanyard
- `herr-oezdemir` Herr Özdemir, a club treasurer, man around 52, medium tan skin, black hair greying, moustache, glasses, burgundy v-neck sweater over a shirt
- `herr-kraus` Herr Kraus, a club member, man around 62, light skin, bald with a grey fringe, grey stubble, green tracksuit jacket
- `tante-vera` Tante Vera, a woman around 60, light skin, voluminous curly dyed-red hair, big earrings, purple blouse
- `ole` Ole, a man around 28, light skin, shaggy dark blond hair, sleepy eyes, plain grey hoodie
- `pia` Pia, a woman around 21, light skin, blonde hair in a long braid, turquoise sweater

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

## Phase 4 · Wiedersehen und Kontakte (2 Sitzungen)

- [ ] **4.1 Wiedersehen in der Szene**: Die Person steht wieder da, sagt „Hey, schön dich zu
  sehen!“, du wählst, worauf du sie ansprichst (die vorhandenen Wiedersehen-Fragen). Richtig →
  sie freut sich (Mimik „freut“), falsch → sie schaut enttäuscht (5. Mimik nötig).
- [ ] **4.2 Kontaktbuch**: jede getroffene Person mit Bild und dem, was du über sie weißt
  (füllt sich, wenn du Fragen richtig hast; vergessene Fakten verblassen, wenn eine
  Wiederholung fällig ist). Das ist die Belohnung, die man sammeln will.

- [~] **4.3 Auffrischen nach langer Pause** *(Ablauf fertig; A3-Knopf, Stimme, weitere Texte offen)*: War man länger als ~7 Tage weg (oder stauen sich
  viele fällige Wiedersehen), kommt vor dem Üben „Was bisher geschah“: Miro erzählt in 20–30 s,
  wer die Person ist, wo man sie traf und worum es ging, mit Szene. **Ohne die abgefragten
  Details** (sonst wird aus Erinnern Wiedererkennen). Knopf „Ich weiß noch alles“ zum
  Überspringen. Liegt man danach trotzdem daneben: im Feedback „Geschichte nochmal hören“.

## Phase 5 · Üben-Tab (3–4 Sitzungen)

- [ ] **5.1 Lesen** (die fünf Lese-Kapitel) zieht hierher um, mit eigenem Pfad.
- [ ] **5.2 Gedächtnispalast**: Miro führt durch einen Raum (ein Bild pro Station), du legst
  Dinge ab und holst sie später wieder.
- [ ] **5.3 Namen und Gesichter**: nutzt die Porträts, die wir ohnehin erzeugen.
- [ ] **5.4 Zahlen und Listen** (kurze Runden, Bestzeit).
- [ ] **5.5 Tägliche Wiederholung**: „Fällig heute“ oben im Üben-Tab.

## Phase 6 · Feinschliff und Abschied von der alten Oberfläche (2 Sitzungen)

- [ ] 6.2 Töne, Vibration, Übergänge (Emil-Kowalski-Regeln wie bisher).
- [ ] 6.3 Gewicht und Tempo: Bilder lazy laden, nur Orte in der Nähe vorab cachen.
- [ ] 6.4 Schalter entfernen, alte Startseite/Pfad löschen, README neu schreiben.

---

## Wie wir arbeiten (damit es nach Wochen noch klappt)

- **Eine Sitzung = ein Schritt.** Am Anfang: diesen Plan lesen. Am Ende: Häkchen setzen,
  „Stand“ aktualisieren (Datum, nächster Schritt, Offenes), committen und pushen.
- **Neue Ideen** kommen nicht sofort in den Code, sondern unten in „Ideen-Parkplatz“.
- **Entscheidungen** mit Datum ins „Entscheidungs-Logbuch“, damit wir sie nicht neu diskutieren.
- **Prototyp vor App** bei allem, was neu aussieht (wie die Flohmarkt-Szene): erst eine HTML-
  Datei in `design-explorations/`, abnicken, dann einbauen.
- **Rohbilder** bleiben in `design-assets/raw/` (Originale, für spätere Änderungen), in die App
  kommen nur verkleinerte WebP-Dateien.

## Entscheidungs-Logbuch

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

- 2026-12-06 · Figma zuerst: neue Screens in Figma („✨ Neues Konzept“) abnicken, dann bauen.
- 2026-12-06 · Die Welt wächst in Stufen: Wohnhaus → Block → Viertel → Stadt.
- 2026-12-06 · Auffrischen nach Pause verrät keine abgefragten Details, ist überspringbar.
- 2026-12-06 · Miro in Feiern animiert aus Teilen (kein GIF), damit scharf und steuerbar.
- 2026-12-06 · Stufen: Orte mit Fortschritt bleiben immer offen, damit fällige Wiedersehen nie
  hinter einer Stufe verschwinden. 2 Level pro Ort machen ihn „voll“.
- 2026-12-06 · Begrüßung fragt kein Training mehr ab und schaltet das Viertel an; Tagesziel
  wird in Minuten gezeigt, intern bleiben es Karten.
- 2026-12-06 · Konzept (Figma Reihen 1–9, Feier-Prototyp) abgenickt; Bau nach Plan.
- 2026-12-06 · „Runde geschafft“ feiert (Konfetti, Strahlen) erst ab 60 % Genauigkeit,
  darunter ruhig mit stolzem Miro, damit Feiern nicht leer wirkt.

## Ideen-Parkplatz

- Tageszeit auf der Karte (morgens/abends andere Beleuchtung)
- Personen erwähnen einander („Sophie hat mir erzählt …“) als Querverbindungen
- Miro als Begleiter in jeder Szene (sitzt auf einer Kiste, reagiert)
