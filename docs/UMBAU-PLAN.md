# SPUR-Umbau: „Miros Viertel“

Dieser Plan ist das Gedächtnis des Projekts. Wer weitermacht (du oder Claude), liest **zuerst
„Stand“**, dann den nächsten offenen Schritt. Nach jeder Sitzung werden „Stand“ und die Häkchen
aktualisiert und committet.

> **Neue Sitzung starten:** „Lies docs/UMBAU-PLAN.md und mach den nächsten offenen Schritt.“

---

## Stand

- **Zuletzt:** 2026-12-05. Schritt 0.1: Prototypen, Emre-Bilder, Plan und Freistell-Skript
  committet. Push auf `main` → Vercel baut automatisch (Production), dauert ~1 Minute. In den
  Einstellungen steht unten jetzt „Stand <Datum, Uhrzeit> (<Commit>)“.
- **Nächster Schritt:** 0.1 abschließen (am Handy den Stand in den Einstellungen prüfen), dann 0.2
- **Offen/blockiert:** Die Vercel-Adressen pro Deploy sind mit Vercel-Login geschützt; welche
  Adresse am Handy installiert ist, weiß nur der Nutzer. Hier eintragen: `____`

---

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

- [~] **0.1 Aufräumen und sichern.** Prototypen, Assets und `scripts/cutout.swift` committen.
  Prüfen, dass Push auf `main` automatisch auf Vercel landet und die App am Handy (als PWA
  installiert) die neue Version zieht. *Fertig, wenn* eine sichtbare Mini-Änderung nach dem
  Push am Handy erscheint.
- [ ] **0.2 Stilbibel** `design-assets/STIL.md`: die exakten Gemini-Prompts für Figuren
  (Stil C, flach/App-Stil), Orte, Mimik-Varianten (neutral, spricht, freut, neugierig),
  Bildgrößen, Hintergrund für sauberes Freistellen, Farbpalette. Dazu der Ablauf
  „Bild → Download → `swift scripts/cutout.swift` → WebP“ als Schritt-für-Schritt. *Fertig,
  wenn* jemand ohne dieses Gespräch eine neue Figur im gleichen Stil erzeugen kann.
- [ ] **0.3 Asset-Skript** `npm run assets:scene`: nimmt Rohbilder aus `design-assets/raw/`,
  stellt frei, verkleinert und schreibt WebP nach `public/assets/` (Figur ≤ 120 KB, Szene
  ≤ 200 KB). `sharp` ist schon da. *Fertig, wenn* Emre und Flohmarkt als WebP vorliegen und
  zusammen unter 1 MB wiegen.
- [ ] **0.4 Datenformat für Orte und Szenen** festlegen, in `src/content/world.json`
  ergänzen (nicht neu erfinden, die Figuren gibt es schon):

  ```json
  "places": [{
    "id": "flohmarkt", "name": "Flohmarkt im Park", "map": { "x": 0.62, "y": 0.41 },
    "scene": { "back": "scenes/flohmarkt-hinten.webp", "front": "scenes/flohmarkt-vorne.webp",
               "stand": { "x": 0.5, "y": 0.32, "w": 0.77 } },
    "people": ["emre", "sophie"]
  }]
  ```

  Figuren bekommen `"portrait": "people/emre/"` (vier Mimiken darin). Der Content-Check
  (`npm run check:content`) prüft, dass alle Dateien existieren. *Fertig, wenn* der Check grün
  ist.
- [ ] **0.5 Schalter „Neues Viertel (Beta)“** in den Einstellungen; an: Startseite ist die neue
  Welt, aus: alles wie bisher.

## Phase 1 · Eine Szene in der echten App (2–3 Sitzungen) → erstes Spielen am Handy

- [ ] **1.1 `Scene`-Komponente** (`src/world/Scene.jsx`): drei Ebenen, leichte Parallaxe,
  Figur mit Mimik-Wechsel, Mundbewegung über die Lautstärke des echten Audios, Sprechblasen.
  Übernommen aus dem Prototyp. *Fertig, wenn* Emre in der App hinter den Kisten steht und spricht.
- [ ] **1.2 Radio-Lektion** (`src/world/Talk.jsx`): Kopfzeile (X, Fortschritt, Serie, Herzen),
  Abspiel-Panel, Fragen mittendrin (Stimmt das? / Eine Antwort / Wähle 2), Feedback-Leiste.
  Nutzt die vorhandene Engine (`game.js`, `answer.js`, `srs.js`): Zwischenfragen kommen aus
  `popQuiz`, die Fragen danach aus den Teilen des Levels. Bestehende DS-Bausteine
  (`ds/feedback.jsx`, `ds/Button.jsx`) wiederverwenden statt neu bauen. *Fertig, wenn* das
  Flohmarkt-Level q1-flohmarkt komplett spielbar ist und Federn/Intervalle gespeichert werden.
- [ ] **1.3 Fragetypen ergänzen**, die es im Inhalt noch nicht gibt: „Stimmt das?“ und
  „Wähle 2“ als Felder im Kapitel-JSON, Content-Check erweitern.
- [ ] **1.4 Abschluss-Screen** mit Miro, Federn, Genauigkeit, „In einer Woche triffst du Emre
  wieder“. Vorhandene `Celebrations.jsx` anpassen.
- [ ] **1.5 Push und am Handy spielen.** Bildgewichte, Audio-Start auf iOS (erster Tap
  entsperrt Ton), Ladezeit prüfen. *Fertig, wenn* du die Szene unterwegs ohne WLAN spielen
  kannst (Offline-Cache).

## Phase 2 · Die Karte „Miros Viertel“ (2–3 Sitzungen)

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

## Phase 3 · Alle Orte und Menschen (je Ort 1 Sitzung, verteilt über Wochen)

Pro Ort: 1. Hintergrund + Vordergrund erzeugen, 2. Personen in 4 Mimiken, 3. freistellen und
einsetzen, 4. Positionen (`stand`, Sprechblasen) einstellen, 5. am Handy spielen.

Vorschlag, welche vorhandenen Figuren wohin gehören (die Level und Stimmen gibt es schon):

| Ort | Personen | Status |
|---|---|---|
| Flohmarkt im Park | Emre, Sophie | Bilder ✓ (Emre), Sophie fehlt |
| Treppenhaus / Haus | Frau Berger | |
| Büro | Thomas, Sandra, Jana, Tobias, Kolja, Ida | |
| Café am Platz | Mia, Paul, Aylin, Kim, Deniz, Marta | |
| Bei Freunden / WG | Ben, Yusuf, Carla, Jakob, Nele | |
| Omas Wohnung | Oma Ilse, Leon, Tante Vera, Ole, Pia | |
| Schule | Frau Demir, Herr Lindqvist, Frau Petrović | |
| Werkstatt | Meister Kowalski, Frau Heller, Azubi Timo | |
| Wohnungsbesichtigung | Frau Sommer, Jonte, Lea | |
| Vereinsheim | Frau Albrecht, Herr Özdemir, Herr Kraus | |

Aufwand Bilder: 37 Personen × 4 Mimiken + 10 Orte × 2 Ebenen ≈ 170 Bilder. Bei ~20–30
brauchbaren Bildern pro Gemini-Sitzung sind das ~7 Sitzungen. Reihenfolge: zuerst die Orte, die
früh freigeschaltet werden. Orte mit vielen Personen: nicht alle gleichzeitig in der Szene,
sondern die, die im Gespräch vorkommen.

- [ ] 3.1 Flohmarkt fertig (Sophie ergänzen)
- [ ] 3.2 Treppenhaus
- [ ] 3.3 Büro
- [ ] 3.4 Café
- [ ] 3.5 Freunde/WG
- [ ] 3.6 Omas Wohnung
- [ ] 3.7 Schule
- [ ] 3.8 Werkstatt
- [ ] 3.9 Wohnungsbesichtigung
- [ ] 3.10 Vereinsheim

## Phase 4 · Wiedersehen und Kontakte (2 Sitzungen)

- [ ] **4.1 Wiedersehen in der Szene**: Die Person steht wieder da, sagt „Hey, schön dich zu
  sehen!“, du wählst, worauf du sie ansprichst (die vorhandenen Wiedersehen-Fragen). Richtig →
  sie freut sich (Mimik „freut“), falsch → sie schaut enttäuscht (5. Mimik nötig).
- [ ] **4.2 Kontaktbuch**: jede getroffene Person mit Bild und dem, was du über sie weißt
  (füllt sich, wenn du Fragen richtig hast; vergessene Fakten verblassen, wenn eine
  Wiederholung fällig ist). Das ist die Belohnung, die man sammeln will.

## Phase 5 · Üben-Tab (3–4 Sitzungen)

- [ ] **5.1 Lesen** (die fünf Lese-Kapitel) zieht hierher um, mit eigenem Pfad.
- [ ] **5.2 Gedächtnispalast**: Miro führt durch einen Raum (ein Bild pro Station), du legst
  Dinge ab und holst sie später wieder.
- [ ] **5.3 Namen und Gesichter**: nutzt die Porträts, die wir ohnehin erzeugen.
- [ ] **5.4 Zahlen und Listen** (kurze Runden, Bestzeit).
- [ ] **5.5 Tägliche Wiederholung**: „Fällig heute“ oben im Üben-Tab.

## Phase 6 · Feinschliff und Abschied von der alten Oberfläche (2 Sitzungen)

- [ ] 6.1 Onboarding neu: Miro zeigt dir das Viertel, erstes Gespräch nach 60 Sekunden.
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

## Ideen-Parkplatz

- Tageszeit auf der Karte (morgens/abends andere Beleuchtung)
- Personen erwähnen einander („Sophie hat mir erzählt …“) als Querverbindungen
- Miro als Begleiter in jeder Szene (sitzt auf einer Kiste, reagiert)
