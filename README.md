# spur — Gedächtnistraining mit Miro

Progressive Web App für einen einzelnen Nutzer, komplett lokal: kein Server, kein Konto, kein Tracking.
Trainiert zwei Fähigkeiten in täglichen Kurz-Sessions:

- **Zuhören** – beiläufige Details aus Gesprächen behalten und nach Tagen ohne Vorwarnung abrufen.
  Dazu gehört das **Wiedersehen**: Ein paar Tage später triffst du die Person wieder. Worauf
  sprichst du sie an? (Sie hat erzählt, dass sie wandern geht, also: „Und, wie war’s?“)
- **Lesen** – einen Sachtext frei wiedergeben und sich selbst anhand von Kernpunkten bewerten

Aufbau, Komponenten und Copy stammen aus dem Claude-Design-Export (`SPUR App.dc.html`, SPUR
Design System, `design_handoff_spur_app/README.md`). Die Farbwelt kommt von Miro, dem Raben:
**Rabenindigo** (`#5B4BE1`) als Markenfarbe (alle Haupt-Knöpfe wie PRÜFEN und WEITER, gewählte
Antworten, Ladebildschirm), Gold aus Schopf und Schnabel für Federn und Fälliges. Die Spuren
schimmern wie Rabenfedern: Himmelblau fürs Zuhören, Violett fürs Lesen, Indigo für gemischt. Dazu
Smaragd für „richtig“, Rot für Fehler, Orange für den Streak. Aufbau und Bedienung sind
spielerisch wie bei **Duolingo**: Schrift Nunito (rund, kräftig), Knöpfe und Antwort-Kacheln mit
dicker Unterkante, die sich beim Drücken senken. Das Feedback kommt als hellgrüne bzw. hellrote
Leiste von unten. Auf dem Pfad öffnet ein Knoten eine Sprechblase in der Spurfarbe (mit „+X
Federn“), auch gesperrte Knoten sagen, warum sie zu sind. Kapitel-Banner sind voll eingefärbt, mit
Fortschrittsring. Der Dark Mode ist eine „Rabennacht“ in tiefem Indigo (`#16152B`).

Die Bewegung folgt Emil Kowalskis Animations-Regeln (Skills unter
[emilkowalski/skills](https://github.com/emilkowalski/skills)): starke ease-out-Kurven als Tokens
(`--ease-out`, `--ease-in-out`, `--ease-drawer` in `src/styles/tokens.css`), UI-Animationen unter
300 ms, raus immer schneller als rein, nichts erscheint aus `scale(0)`, Dauer-Animationen nur über
`transform`/`opacity` (Equalizer per `scaleY`, Fortschrittsbalken per `clip-path`), Druck-Feedback
über CSS `:active` statt React-State, Popover wachsen aus ihrem Auslöser, Sheets lassen sich auch
mit einem schnellen kurzen Wisch schließen.

## Starten

```bash
npm install
npm run dev            # Entwicklung (ohne Service Worker)
npm run build          # Produktions-Build nach dist/
npm run preview        # Build lokal ansehen (mit Service Worker)
npm test               # Tests der Spaced-Repetition- und Spiel-Logik
npm run check:content  # Inhalte prüfen (Schema + jede Musterlösung wird erkannt)
npm run simulate       # 365 Tage mit verschiedenen Nutzern durchspielen, prüft die Regeln des Fragensystems
npm run assets:scene   # Figuren/Orte aus design-assets/raw/ freistellen → WebP (nur Mac, siehe design-assets/STIL.md)
```

`dist/` ist eine rein statische Seite. Für die Installation als App braucht sie HTTPS
(z. B. Cloudflare Pages, Netlify, GitHub Pages). Danach auf dem iPhone in Safari „Teilen →
Zum Home-Bildschirm“, auf Android „App installieren“.

## Bilder aus dem Design-Export übernehmen (einmalig)

Die Miro-Illustrationen (PNG) ließen sich über die Design-Schnittstelle nicht herunterladen.
Bis sie da sind, zeigt die App den Platzhalter aus dem Design System (gestrichelter Kreis mit Feder).

1. In Claude Design das Projekt exportieren bzw. herunterladen und entpacken.
2. `npm run assets -- /Pfad/zum/entpackten/Export`

Das Skript sucht `miro-*.png`, `miro-sorting-cards.png` und `app-icon.png`, verkleinert Miro für
den Offline-Cache auf 480 px, legt alles unter `public/assets/` ab und erzeugt die Home-Screen-Icons
aus dem PNG-Master neu (`npm run icons`). Danach neu bauen.

## Gemeinsame Welt, getrenntes Scheduling

- **Welt** (`src/content/world.json`): Alle Figuren mit Beziehung zu dir, Persönlichkeits-Archetyp
  und Stimmprofil, dazu Orte. Jeder Dialog hat eine `characterId` (die Figur mit der wichtigen
  Info) und `worldRefs` (erwähnte Figuren/Orte). Die Welt verbindet die Spuren nur inhaltlich.
- **Zuhören und Lesen schalten unabhängig frei.** Jede Spur hat ihren eigenen aktuellen Knoten.
  Neue Gespräche kommen in Schwierigkeits-Reihenfolge dazu, danach wird jede Karte nur nach ihren
  eigenen Intervallen fällig, unabhängig von allem anderen. Checkpoints wiederholen nur ihre Spur.
- **Zuhören in zwei Schritten:** Bei neuen Gesprächen gibt es zuerst nur Stimmen. Die sprechenden
  Figuren erscheinen als Porträts in ihrer festen Farbe (im selben Gespräch nie dieselbe), die
  aktive Figur leuchtet und atmet, die andere tritt zurück. Ein Ring um den Play-Knopf zeigt, wie
  weit das Gespräch ist, zwei Punkte die verbleibenden Wiedergaben. Es gibt höchstens 2
  Wiedergaben, kein Text und keine Frage. Danach kommen die Fragen. Bei fälligen Wiederholungen
  entfällt der Hör-Schritt.
  Nur wenn Vorlesen komplett scheitert, lässt sich der Text ausnahmsweise einblenden.

### Archetypen

| Archetyp | pitch | rate | Beispiele |
|---|---|---|---|
| hibbelig-aufgeregt | 1.35 | 1.2 | Frau Berger (Nachbarin), Tante Vera, Kim |
| monoton-trocken | 0.85 | 0.88 | Thomas (Kollege), Meister Kowalski |
| warm-ruhig | 1.02 | 0.92 | Oma Ilse, Marta |
| energisch-jung | 1.2 | 1.12 | Mia (Freundin), Azubi Timo |
| müde-genervt | 0.9 | 0.82 | Sandra (Kollegin), Frau Heller |
| sachlich-neutral | 1.0 | 1.0 | Jana (Chefin), Frau Demir |

Die Faktoren wirken an zwei Stellen. Bei den mitgelieferten Aufnahmen werden sie in edge-tts-Werte
umgerechnet (Tempo in %, Tonhöhe in Hz, 50 Hz pro Faktor-Einheit). Bei der Gerätestimme als
Fallback werden sie direkt als `pitch`/`rate` gesetzt. Dort wird zusätzlich eine Stimme nach
Geschlecht und `voiceNameHints` gesucht.

## Vorlese-Stimmen

Dialoge und Texte werden nicht live vom Gerät vorgelesen, sondern mit mitgelieferten Audiodateien
(`public/audio/`). Es gibt zwei Quellen, die App nimmt pro Dialog/Text immer die bessere, die
vollständig da ist:

1. **Gemini-TTS** (Google AI Studio, kostenloser API-Key): lebendige Stimmen mit Regieanweisung.
   Jede Figur hat eine feste Gemini-Stimme (`voiceProfile.geminiVoice` oder passend zum Archetyp
   aus dem Pool), der Archetyp wird zur Regieanweisung („müde und genervt, leicht seufzend“).
   Optional pro Zeile `tone` für mehr Ausdruck. Miro liest die Lesetexte.
2. **edge-tts** (neuronale Microsoft-Stimmen) als Ersatz, solange ein Level noch keine
   Gemini-Fassung hat. Tempo und Tonhöhe kommen aus dem Archetyp.

```bash
npm run audio                                   # edge-tts: nur Neues/Geändertes
npm run audio -- --engine=gemini                # Gemini, so viele Level wie das Kontingent hergibt
npm run audio -- --engine=gemini --plan         # zeigt, welche Level noch offen sind
npm run audio -- --engine=gemini --max=3        # höchstens 3 Level
npm run audio -- --engine=gemini --cached       # nur vorhandene Aufnahmen neu schneiden, keine Anfrage
```

**So spart Gemini Anfragen:** Das Gratis-Kontingent liegt bei ca. 10 Anfragen pro Tag. Deshalb
wird ein ganzes Level (alle Teile einer Geschichte, bis zu ~2,5 Minuten) in **einer** Anfrage
gesprochen, mit beiden Stimmen im Gesprächsmodus. Danach schneidet `scripts/gemini-tts.mjs`
die Aufnahme an den Pausen in die einzelnen Zeilen: Die Schnitte werden so gewählt, dass
Pausenlänge und erwartete Länge jeder Zeile zusammen passen. Anschließend schreibt
[whisper.cpp](https://github.com/ggerganov/whisper.cpp) jeden Abschnitt lokal mit und
vergleicht ihn mit dem Skript. Falsche Schnitte werden an anderen Pausen repariert. Reicht das
nicht (Gemini holt mitten in einer Zeile Luft, spricht eine Zeile doppelt oder macht beim
Sprecherwechsel kaum Pause), schreibt Whisper die ganze Aufnahme mit Wort-Zeitstempeln mit, das
Skript wird daran ausgerichtet und jeder Abschnitt einzeln von seinem ersten bis zum letzten Wort
geschnitten (doppelt Gesprochenes fällt weg). Weil Whisper bei längeren Stücken manchmal einen
kurzen Satzanfang verschluckt, gibt es bei der Prüfung eine Zweitmeinung (das Stück in Teilen
mitschreiben). Klappt alles nicht, bleibt das Level offen (mit `--retry-items` Teil für Teil neu
anfragen), nie falsch geschnitten gespeichert. Nach einer Verbesserung am Schnitt holt
`--cached` aus den Aufnahmen im Cache, was geht, ohne eine einzige Anfrage. Level mit
drei Figuren brauchen zwei Anfragen (höchstens zwei Stimmen pro Anfrage). Insgesamt sind es ca.
40 Anfragen für die ganze App. Ein neuer Lauf macht dort weiter, wo der letzte aufgehört hat.
Rohaufnahmen bleiben in `.audio-cache/` (nicht im Git), damit nie doppelt angefragt wird.

Voraussetzungen:

- `GEMINI_API_KEY=…` in `.env.local` (nicht im Git), Key aus [AI Studio](https://aistudio.google.com/apikey)
- `brew install ffmpeg whisper-cpp` und das Whisper-Modell nach `~/.cache/whisper/`:
  `curl -L -o ~/.cache/whisper/ggml-small.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin`
- für edge-tts: [uv](https://docs.astral.sh/uv/), edge-tts wird per `uvx` geholt

Einzelne Stimmen vorab anhören: `node scripts/tts-probe.mjs <itemId>` legt die Gemini-Fassung
neben die bisherige in `audio-probe/`.

Nach neuen Kapiteln oder Figuren: `npm run audio` (bzw. mit Gemini), danach committen. Vercel
baut nur und vertont nichts. Im Gratis-Tarif darf Google die Eingaben (hier nur die erfundenen
Texte) zur Verbesserung nutzen. edge-tts nutzt den inoffiziellen Vorlese-Dienst des
Edge-Browsers, das ist eine Grauzone. Das Vertonen passiert nur einmal beim Entwickeln: Die App
selbst spielt nur die mitgelieferten Dateien ab und schickt nichts an einen Server. Fehlt eine
Datei, liest die Gerätestimme.

## Wie gelernt wird

| Prinzip | Umsetzung |
|---|---|
| Spaced Repetition (Ebbinghaus) | Intervalle 1 · 2 · 4 · 8 · 16 · 30 · 60 · 120 · 240 Tage. Gut erinnert → eine Stufe weiter (nach einer langen Pause zählt die echte Pause), teilweise → Stufe bleibt, kaum etwas → zwei Stufen zurück. Neue Karten starten bei Stufe −1 (sofort fällig). `src/engine/srs.js` |
| Retrieval Practice | Fällige Wiederholungen zeigen nie den Originaltext, nur Frage bzw. Thema. Erst nach der Antwort kommt das Original als Gedächtnisstütze. Wer bei einer Hör-Frage die passende Stelle nachhört, bekommt höchstens „richtig mit Hilfe“ (zählt wie teilweise). |
| Desirable Difficulty (Bjork) | Kapitel werden länger und dichter: von 3 Details in 2 Sätzen bis zu 6 Details in Gesprächen mit mehreren Personen, von 3 bis zu 6 Kernpunkten. Ab Kapitel 3 gemischte Checkpoints. |
| Interleaving | Neue Lektionen mischen bis zu 3 fällige Karten der anderen Spur ein. Folgefragen zu einem Gespräch kommen erst später in der Session („Ich frage später nach“). Bei „Beides“ wechseln sich die Kapitel ab. In Wiederholungen kommen höchstens zwei Fragen am Stück zu derselben Person; über der Frage steht, um wen es geht. |
| Transfer in den Alltag | Zu jedem Gespräch gibt es eine **Wiedersehen**-Frage: „Eine Woche später triffst du Emre. Was fragst du ihn?“ Nur eine Antwort greift auf, was er wirklich erzählt hat, die anderen sind falsch erinnerte Details („Riemen“ statt „Nadel“). Als eigene Karte kommt sie Tage später wieder, also genau dann, wenn man die Person im echten Leben wiedersehen würde. |

Antwortprüfung beim Zuhören: Groß-/Kleinschreibung und Umlaute werden normalisiert. Ein
Schlüsselwort zählt auch mit einem Tippfehler (Levenshtein ≤ 1, Buchstabendreher inklusive).
Fragen mit mehreren Details geben Teilpunkte. Wird eine richtige Antwort nicht erkannt, kannst du
sie im Feedback selbst als gemerkt zählen.

## Spielregeln

- **Federn:** +10 gut erinnert, +5 teilweise, +2 kaum etwas. Teilnahme bringt nie 0.
- **Streak:** +1 pro Kalendertag mit mindestens einer Karte. Nach einer Lücke einmalig der Screen
  „Gestern war Pause. Macht nichts.“, der längste Streak bleibt stehen.
- **Fehler kosten nichts.** Was nicht saß, kommt am Ende der Runde noch einmal (einmal, ohne Einfluss
  auf das Intervall). Antworten, Zwischenfragen und Wortkarten liegen bei jedem Auftritt in neuer
  Reihenfolge, nie zweimal gleich hintereinander (`src/engine/shuffle.js`).
- **Meilensteine** 7, 14, 30, 50, 100 … Tage: Flammen-Screen, +50 Federn und ein **Ruhetag** (höchstens
  3 in Reserve). Ein verpasster Tag verbraucht ihn von selbst, die Serie läuft weiter. Reicht der
  Vorrat nicht für die ganze Lücke, bleibt er erhalten.
- **Tagesziel** 1 / 3 / 5 / 8 Karten (3 empfohlen). Wird es erreicht, feiert ein eigener Screen
  „Tagesziel geschafft!“, danach geht es zurück zum Pfad (nie in eine Sackgasse, auch mitten in
  einem Level). Öffnet man die App mit erreichtem Ziel und ohne Fälliges, kommt „Für heute ist
  alles gemerkt“ mit „Weiter mit …“ (angefangenes Level), „Freiwillige Runde“ und „Zum Pfad“.
- **Nach einer Runde:** Ergebnis (Federn · Genauigkeit · Zeit) → Streak-Screen (einmal am Tag,
  groß bei Meilensteinen, dann der Ruhetag) → Tagesziel geschafft → Kapitel geschafft → Pfad, wo sich das
  Segment füllt.
- **Kopfzeile:** Streak und Federn lassen sich antippen. Darunter klappt eine Tafel auf:
  Woche mit geübten Tagen, Ruhetagen und längstem Streak, Federn heute und insgesamt mit „Fragen im
  Gedächtnis / davon langfristig (ab 16 Tagen Abstand)“.
- **Töne** sind standardmäßig an (kleine Web-Audio-Akkorde, keine Dateien), abschaltbar.

## Level, Teile und Inhalte

Jeder Knoten im Pfad ist ein **Level** aus 3–4 **Teilen**. Ein Teil ist ein Abschnitt einer
längeren Geschichte (ein Gespräch) oder ein Text einer Themenreihe, jeweils mit **3–4 Fragen**.
Ein Tippen auf den Knoten startet genau den nächsten offenen Teil: erst hören bzw. lesen, dann
die Fragen dieses Teils.

**Zwischenfragen:** Beim ersten Hören eines Gesprächs hält das Audio nach etwa 10–15 Sekunden
an, bei Gesprächen ab ~35 Sekunden etwa 25–30 Sekunden später ein zweites Mal. Von unten fährt
eine kurze Frage hoch, z. B. „Wo hat Thomas die Plätze freigehalten?“.
Nach dem Prüfen sieht man kurz, ob es richtig war, dann fährt das Sheet wieder hinunter und das
Audio läuft weiter. Bei der zweiten Wiedergabe wird nicht nochmal gefragt. Zwischenfragen sind
nur ein Aufmerksamkeits-Check und zählen nicht für Intervalle oder Federn. Im Inhalt
stehen sie als `popQuiz` am Dialog. `after` ist die Textstelle, nach der angehalten wird: bei
Gesprächen nach der Zeile, die sie enthält, bei Monologen genau dort (muss ein Satzende sein,
der Monolog wird beim Vertonen an dieser Stelle in Audio-Abschnitte geteilt). Bei „Nur hören“
gibt es keine Zwischenfragen.

**Erledigte Level nochmal:** Ein Tippen auf ein abgeschlossenes Level öffnet eine Auswahl: erst
den Teil wählen (vorausgewählt ist der, der am längsten her ist), dann den Modus:

| Modus | Ablauf | Wirkung |
|---|---|---|
| Hören + Fragen (bzw. Lesen + Fragen) | Original mit Zwischenfragen, dann alle Fragen | Übung, Intervalle bleiben |
| Nur Fragen | Fragen aus dem Gedächtnis, mit „Stelle anhören“ | fällige zählen als Wiederholung, sonst Übung |
| Nur hören (bzw. Nur lesen) | nur das Original, beliebig oft | keine |

Bei fälligen Leveln steht „Wiederholen“ obenan, die freie Auswahl klappt darunter auf.

**Fragen zu früheren Geschichten** (fällige Wiederholungen, „Nur Fragen“, Checkpoints, eingestreute
Wiederholungen, Pop-up-Tests): Vor der ersten Frage zu einer Geschichte kommt ein Zwischenscreen
„Prüfen wir, was du noch von „Noras Umzug“ weißt.“ mit Teil, Figuren, wann gehört und Anzahl
Fragen. Bei Hör-Fragen spielt „Stelle nochmal anhören“ genau die Zeile(n) mit der Antwort
(gefunden über das `quote` der Frage, bei kurzen Antworten samt der Zeile davor; ohne Zitat das
ganze Gespräch). Die Wertung:

| Rahmen | Bedeutung | Zählt als |
|---|---|---|
| grün | richtig, ohne Hilfe | gut gemerkt (+10 Federn, Intervall wächst) |
| gelb | richtig, aber Stelle nachgehört | teilweise (+5, Intervall bleibt) |
| rot | falsch | kaum etwas (+2, zurück auf Stufe 0) |

**Streitgespräche** (Kapitel „Zwei Meinungen“): Zwei Figuren vertreten gegensätzliche
Standpunkte und einigen sich über drei Teile hinweg. Gefragt wird auch, wer welches Argument
gebracht hat.

**Wiedersehen-Fragen** (`detail_match` mit `followUp: true`, id `w1`, immer die letzte Frage eines
Gesprächs): Die Person (`meet`) erscheint als Porträt, die Antworten sind Sprechblasen. Sie sind
optional und kommen frühestens zwei Tage nach dem Gespräch.

**Merksachen:** Gemerkt wird eine Sache („Thomas kam erst um zehn“), nicht eine Frage. Jede
Merksache lässt sich in mehreren Formen abfragen: Stimmt das?, Auswahl, Lücke, Was passt nicht?,
Wer war’s?, frei antworten, Satz ergänzen. Dieselbe Form kommt frühestens nach 30 Tagen wieder,
nie zweimal direkt hintereinander; wer sicher ist, bekommt schwerere (`src/engine/facts.js`).
Die Angaben stehen in `src/content/facts/<kapitel>.json`:

```jsonc
{ "z6-beispiel-d": [
  { "id": "q1", "g": "kern" /* | "detail" | "beiwerk" */,   // bestehende Frage aus dem Kapitel
    "satz": "Tamara zieht {nach Graz}.", "falsch": ["nach Wien", "nach Linz", "nach Wels"] },
  { "id": "f1", "g": "detail", "satz": "…{…}…", "falsch": ["…", "…", "…"],   // neue Merksache
    "frage": "…?", "antworten": [["…"]], "zitat": "wörtlich aus dem Text",
    "wer": ["Wer …?", "Name"], "ueberholtDurch": "anderes-gespraech-d:q2" }
] }
```

**Tagesplan** (`src/engine/plan.js`): höchstens 8 Fragen am Tag, Kern vor Detail vor Beiwerk. Was
übrig ist, wartet; Beiwerk, das über 90 Tage wartet, wird still abgelegt. Überholte Merksachen
werden nicht mehr gefragt. `npm run simulate` prüft das über 365 Tage mit fünf Nutzertypen.

Am Knoten zeigt ein **Segment-Ring** den Stand: ein Bogen pro Teil. Geschaffte Teile sind voll
in der Spurfarbe, offene grau. Nach einem geschafften Teil füllt sich das Segment auf dem
Pfad sichtbar. In der Übung steht oben „Teil X · Frage Y von Z“.

Jede JSON-Datei in `src/content/chapters/` ist ein Kapitel. Ein neues Kapitel ist einfach eine
neue Datei, danach `npm run check:content` und `npm run audio`.

```jsonc
{
  "id": "zuhoeren-6", "order": 6, "title": "…", "track": "listen" /* | "read" | "mixed" */, "difficulty": 6,
  "lessons": [                                         // Level, beliebig viele
    { "id": "z6-beispiel", "title": "Beispiel", "items": [   // 3–4 Teile pro Level
      { "id": "z6-beispiel-d", "type": "dialog", "title": "…", "characterId": "frau-berger",
        "text": "…"                                   /* oder "lines": [{ "who": "Name", "text": "…" }] */,
        "popQuiz": [{ "after": "…Textstelle.", "prompt": "Zwischenfrage?", "answers": [["…"]], "solution": "…" }],
        "subExercises": [                              // 3–4 Fragen pro Teil
          { "id": "q1", "type": "recall_text", "prompt": "Frage?", "answers": [["Jonas", "Bruder"]], "solution": "…", "quote": "„…“" },
          { "id": "s1", "type": "sequence_events", "prompt": "Was passierte zuerst?", "events": ["…", "…", "…"] },
          { "id": "m1", "type": "detail_match", "prompt": "…", "options": ["…", "…", "…"], "correct": ["…"], "quote": "„…“" },
          { "id": "w1", "type": "detail_match", "followUp": true, "meet": "Frau Berger",   // immer zuletzt, optional
            "prompt": "Ein paar Tage später triffst du Frau Berger. Worauf sprichst du sie an?",
            "options": ["Richtig erinnert …", "Falsches Detail …", "…"], "correct": ["Richtig erinnert …"], "quote": "„…“" }
        ],
        "worldRefs": { "charactersReferenced": [], "locationsReferenced": [] } },
      { "id": "l6-text-t", "type": "text", "title": "…", "topic": "…", "paragraphs": ["…"], "keyPoints": ["…"],
        "subExercises": [{ "id": "retell", "type": "recall_text" }, /* + 2–3 weitere Fragen */] }
    ] },
    { "id": "z6-checkpoint", "type": "checkpoint", "title": "Checkpoint" }
  ]
}
```

Werden Karten-IDs umgebaut, etwa weil ein Gespräch in zwei Teile geteilt wird, trägt man die
alte und die neue ID in `src/content/migrations.json` ein. Verlauf und Intervalle wandern beim
nächsten Start mit.

Mitgeliefert: 12 Kapitel mit 34 Leveln, 102 Teilen und 445 Fragen. Davon sind 253 Freitext,
33 Nacherzählen, 20 Reihenfolge, 70 Auswahl und 69 Wiedersehen. Dazu kommen 121 Zwischenfragen in
den 69 Gesprächen. Ein Teil hat 82–193 Wörter (Schnitt 124).

## Testlevel (nur lokal)

Mit `npm run dev` gibt es unter **http://localhost:5173/testlevel** eine Test-Version der App:

- **Eigener Spielstand** (IndexedDB-Schlüssel `test-state`), der echte Fortschritt bleibt unberührt.
- **Zwei Test-Kapitel** aus echten Gesprächen und Texten samt Audios: Gespräche mit zwei Stimmen
  und Zwischenfragen, ein Monolog, Freitext mit Teilpunkten, Auswahl, Reihenfolge, ein
  Streitgespräch, Lesetexte mit Nacherzählen und ein Checkpoint (`src/dev/testlevel.jsx`).
- **🧪-Menü** unten links springt direkt in jede Situation: neu anfangen, alles fällig
  (Zwischenscreen, „Stelle anhören“, Intervall-Schritt), alles erledigt (Teil-Auswahl), kurz
  vor Kapitelende, Pop-up-Test, Tagesziel geschafft, Streak-Meilenstein, Ruhetag
  eingesetzt, Streak gerissen, Onboarding.
- **Spickzettel** (im Menü abschaltbar): zeigt bei jeder Frage die Lösung und wie man
  „teilweise“ auslöst, damit sich grün, gelb und rot gezielt testen lassen.

`main.jsx` lädt das Testlevel nur, wenn `import.meta.env.DEV` gilt. Im Build (Vercel) fällt der
Zweig samt `src/dev/` und Spickzettel komplett weg.

## Pfad

- **Start-Blase:** Über dem aktuellen Knoten wippt „Start“ (bzw. „Weiter“, wenn das Level schon
  angefangen ist). Kapitel-Banner zeigen „x von y geschafft“.
- **Sticky Kapitel-Leiste:** Sobald das Banner eines Kapitels ganz nach oben weggescrollt ist,
  zeigt eine schmale Leiste unter der Statusleiste, in welchem Kapitel du gerade bist (vorher
  stünde der Titel doppelt da). Die Erkennung läuft über einen IntersectionObserver auf die
  Banner. Antippen springt zum Kapitelanfang.
- **„Zur aktuellen Position“:** Ist der nächste fällige bzw. unerledigte Knoten außer Sicht,
  erscheint unten rechts ein runder Button, ebenfalls über einen IntersectionObserver erkannt.
  Antippen scrollt sanft zurück.

## Zufällige Erinnerungs-Pop-ups

Unabhängig vom Pfad-Scheduling (`src/engine/game.js`, `schedulePopup` / `pickPopup`):

- Wird ein Kapitel abgeschlossen, bekommt es mit 60 % Wahrscheinlichkeit einen Pop-up-Termin.
  Der Termin liegt zufällig 3–5 Tage später, auch über die Tageszeit gestreut. 40 % der
  Kapitel bekommen bewusst nie eines.
- Beim Öffnen des Pfads erscheint höchstens ein Pop-up pro Tag. Sind mehrere fällig, wird
  eines zufällig gewählt. Die anderen rutschen erneut 3–5 Tage zufällig nach hinten.
- **„Kurzer Test“** stellt 3 zufällige Übungen aus dem ganzen Kapitel. Die Intervalle bleiben
  unberührt, Streak und Tagesziel auch, es gibt nur Bonus-Federn. **„Nicht jetzt“** schließt
  das Pop-up folgenlos.

## Daten & Datenschutz

- Alles liegt in IndexedDB auf dem Gerät (Fallback: localStorage). Schrift (Nunito), Icons
  (Lucide) und Vorlese-Audios sind mitgebündelt. Ausnahmen sind die Push-Erinnerungen und die Sicherung (beide freiwillig, siehe unten).
  Der Service Worker cacht alles für die Offline-Nutzung.
- „Fortschritt zurücksetzen“ löscht Karten, Intervalle, Federn und Streak. Die Einstellungen bleiben.
- **Sicherung** (freiwillig, Profil → „Sicherung“): Der Stand wird am Gerät gepackt und mit AES-GCM
  verschlüsselt (`src/engine/backup.js`). Schlüssel und Ablage-Nummer entstehen beide aus dem
  20-stelligen Code (95 Bit Zufall, ein Prüfzeichen). Der Server (`api/backup.js`, Regeln in
  `src/engine/vault.js`, Upstash Redis) kennt nur Nummer und Block, nie Code oder Inhalt. Der Name
  wird vorher entfernt. Er hebt neben der aktuellen eine ältere Fassung auf (höchstens wöchentlich
  getauscht) und löscht beides zwei Jahre nach der letzten Sicherung oder beim Ausschalten.
  Überschrieben wird nur die Fassung, die das Gerät zuletzt gesehen hat; sonst fragt die App.
  Ohne Code ist die Sicherung nicht lesbar. Daneben gibt es eine unverschlüsselte Datei zum
  Speichern und Laden. Im Dev-Server liegt die Ablage im Arbeitsspeicher (`vite.config.js`).
- Erinnerungen kommen per **Web Push** (`api/push/[action].js`, Logik in `src/engine/nudge.js`):
  Das Handy schickt dem Push-Server eine kleine Zusammenfassung (Erinnerungszeit, Zeitzone, zuletzt
  geübt, übliche Übungszeiten, Serie, fällige Karten, Namen/Orte der bekannten Leute — keine
  Antworten und nicht deinen Namen, den setzt erst das Handy ein). **Takt:** Upstash QStash ruft alle
  15 Minuten `/api/push/tick` auf; den Zeitplan legt der Server selbst an, sobald `QSTASH_TOKEN` in
  Vercel gesetzt ist. GitHub Actions (`.github/workflows/push-tick.yml`) bleibt als Reserve, startet
  aber nur wenige Male am Tag. `/api/push/status` zeigt, wann der Takt zuletzt lief. Höchstens drei
  Mitteilungen am Tag mit mindestens zwei Stunden Abstand, keine nach dem Üben, nach Pausen
  seltener. **Zeiten:** die gewählte Zeit gilt immer; die anderen und die Ruhezeit richten sich nach
  dem eigenen Rhythmus der letzten sechs Wochen, Wochenende getrennt (`src/engine/rhythm.js`).
  Ohne Daten: Mittag/Abend/Vormittag zwischen 8:00 und 21:30. Verpasste Zeitfenster werden bis zu drei
  Stunden nachgeholt, nie in die Ruhezeit hinein. Die Art der Nachricht („Emre hat nach dir gefragt“, „Wiedersehen mit …“, fällige Karten,
  Serie) wird nach Öffnungsrate gewählt. Speicher: Upstash Redis (Gratis-Tarif, über Vercel
  verbunden); die VAPID-Schlüssel erzeugt der Server selbst. Optional `GEMINI_API_KEY` in Vercel:
  Texte werden dann in der Stimme der Figur umgeschrieben. Ohne Push-Anmeldung gilt weiter die
  lokale Erinnerung. Auf iOS geht Push ab 16.4 und nur für installierte PWAs.

## Abweichungen vom Design (bewusst)

- **Token-Kollision:** In den Tokens ist `--text-body` doppelt belegt (Farbe in `colors.css`,
  15 px in `typography.css`). Die Größe gewinnt, `color: var(--text-body)` war damit ungültig.
  Die Farbe heißt deshalb hier `--text-ink`.
- **Dark Mode:** Die Dark-Tokens lassen die Soft-Flächen hell. Für lesbaren Kontrast sind sie
  hier dunkel abgeleitet. Standard ist Light, wie abgenommen.
- **„Teilweise“-Feedback:** Das Design kennt nur richtig/daneben, die Bewertung hat aber drei Stufen.
  „Teilweise“ nutzt deshalb Amber-Töne aus den Tokens.
- **Einstellungen:** Zusätzlich gibt es die Zeile „Training“ (Zuhören / Lesen / Beides), weil das
  Onboarding „Du kannst das später jederzeit ändern“ verspricht. Die Erinnerungszeit bietet
  zusätzlich 21:00, passend zum Onboarding.
- Nach „kaum etwas“ geht eine Karte zurück auf Stufe 0 (1 Tag), wie im Auftrag. Die Annahme im
  Handoff wäre Stufe 1 gewesen.

## Struktur

```
src/engine/    Logik ohne UI: srs.js, answer.js, rhythm.js, shuffle.js, game.js (Serie, Ruhetage, Pfad, Sessions), content.js, storage.js
src/content/   Kapitel als JSON
src/ds/        Design-System-Komponenten (nachgebaut aus ds-components/)
src/screens/   Splash, Onboarding, Home/Pfad, Lektion, Intervall, Abschluss-Screens, Einstellungen
src/sw.js      Service Worker (Offline-Cache, lokale Erinnerung)
scripts/       Icons, Asset-Import, Content-Check
```
