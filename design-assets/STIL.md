# Stilbibel: Figuren und Orte für „Miros Viertel“

Ziel: Jede neue Figur und jeder neue Ort sieht aus, als käme er aus derselben Hand wie Emre und
der Flohmarkt, auch wenn wir Wochen später in einem neuen Gemini-Chat weitermachen.

**Kosten: null.** Gemini im Browser (gratis, mit Google-Login), Freistellen lokal mit Apple
Vision. Keine Bezahldienste.

**Gemini-Chat mit Emre, Miro und dem Flohmarkt:** https://gemini.google.com/app/7f920f78b99a86be
(Chat „Emre and Miro“). Mimiken und Varianten bestehender Bilder dort weitermachen, weil der
Chat den Stil hält. Für eine neue Figur oder einen neuen Ort einen neuen Chat nach Abschnitt 2
bzw. 3 öffnen.

---

## 1. Der Stil in einem Satz

**Stil C, „flach / App-Stil“:** kräftige flache Vektor-Illustration im Geist moderner
Lern-Apps (eigener Stil, keine Marke kopieren), klare geometrische, dick gerundete Formen,
flache helle Farben mit genau einem weichen Schatten pro Form, **keine Konturlinien**,
vereinfacht, aber klar erkennbar echte Erwachsene mit eigenen Merkmalen.

### Referenzbilder (immer mitschicken)

| Wofür | Datei |
|---|---|
| Figur (Stil, Proportionen, Bildausschnitt) | `design-assets/raw/emre/emre-neutral.png` |
| Ort (Stil, Licht, Perspektive) | `design-assets/raw/scenes/flohmarkt.png` |
| Ort ohne Vordergrund | `design-assets/raw/scenes/flohmarkt-hinten.png` |
| Maskottchen Miro | `public/assets/mascot/miro-neutral.png` |

### Farben

Aus den fertigen Bildern gemessen. Neue Bilder sollten in dieser Welt bleiben: warm, sonnig,
keine grellen Neon-Töne, kein reines Schwarz.

- **Haut und Holz, warm:** `#9F542C` `#B16A3F` `#CA7A2C` `#D58741` `#E7A353`
- **Haare und dunkle Flächen:** `#2C2734` `#38495B` `#484F5D` (nie `#000`)
- **Himmel und Boden, hell:** `#F7E1C5` `#FBE9D2` `#D9BB96`
- **Akzente am Ort:** `#E76E53` `#EE9667` `#D3AE59`
- **Grün (Bäume, Gras):** `#4E6763` `#6E8A74`
- **Freistell-Hintergrund für Figuren:** `#EEEEEE`

### Format

- **Alles im Hochformat 3:4.** Gemini liefert 896 × 1200 px.
- **Figuren:** Hüftbild, frontal, mittig, viel Luft rundherum, einfarbig hellgrauer Hintergrund.
- **Orte:** Frontalansicht auf Augenhöhe. Die Mitte bleibt frei für die Figur. Was vorne
  stehen soll (Tisch, Theke, Kisten), liegt im unteren Drittel.
- **Kein Text, keine Logos, keine Schilder mit Schrift** in irgendeinem Bild.

---

## 2. Ablauf für eine neue Figur

### Schritt A · Neuer Chat mit Stil-Anker

Neuen Gemini-Chat öffnen. Zuerst `emre-neutral.png` hochladen. Vom Mac aus geht das so:

```bash
osascript -e 'set the clipboard to (read (POSIX file "'"$PWD"'/design-assets/raw/emre/emre-neutral.png") as «class PNGf»)'
```

Dann im Gemini-Eingabefeld Cmd+V drücken.

Dazu dieser Prompt (Personenbeschreibung austauschen):

```text
Create an image. The attached image shows the exact art style of my app: bold flat vector
illustration, clean geometric shapes, thick rounded forms, flat bright colors with one soft
shade per shape, no outlines. Use exactly this style, framing and size, but a different
person:

<PERSON>, waist-up, facing the viewer, relaxed neutral friendly expression with mouth closed,
arms resting naturally. No props, no animals. Completely plain flat light grey background
(#EEEEEE), no shadows on the background, generous empty space around the person.
Portrait format 3:4. No text.
```

**Personenbeschreibung, Muster:**

> *Sophie, a woman around 28, light skin with freckles, auburn hair in a loose bun, round
> glasses, teal knit cardigan over a white t-shirt.*

Immer nennen: Alter, Hautton, Haare, ein Erkennungsmerkmal (Brille, Bart, Ohrring) und
Kleidung mit Farbe. Die Kleidungsfarbe so wählen, dass sich die Figuren im selben Ort
unterscheiden.

### Schritt A2 · Im eingebauten Browser von Claude (ohne Hochladen)

Hochladen geht dort nicht. Stattdessen im Chat „Emre and Miro“ bleiben und auf Emre verweisen
(so entstanden Sophie und Frau Berger, Stand 2026-12-06):

```text
Create an image of a new character for the same app as the Emre portrait (the man with curly
black hair and mustard shirt earlier in this chat). Match that Emre image exactly in style,
scale, pose and framing: bold flat vector illustration, clean geometric shapes, thick rounded
forms, flat colors with one soft shade per shape, no outlines, no textures, no patterns. Same
pose as Emre: standing straight, facing the viewer, both arms hanging relaxed straight down at
the sides, hands visible at the bottom near the hips. Same size: top of the head at about 12%
from the top, body cut at the upper thighs at the bottom edge, same head size as Emre. Relaxed
neutral friendly expression, mouth closed. The person: <PERSON>. No props, no animals.
Completely plain flat light grey background (#EEEEEE), no shadow on the background. Portrait
format 3:4. No text.
```

Ohne „arms hanging down“ verschränkt Gemini gern die Hände, ohne „no textures“ bekommen
Strickjacken Rillen. Abholen: Bild per Skript auf eine Canvas mit 640 × 857 px zeichnen,
bildschirmfüllend einblenden (Breite 640 / (800 / innerWidth) CSS-px) und mit einem
Zoom-Bildschirmfoto bei Maßstab 1 holen; das ergibt direkt die 640-px-Datei für `raw/`.

**Gratis-Limit für Bilder:** nach etwa 10 Bildern am Tag meldet Gemini „I can create more
images as soon as your limit resets“. Dann am nächsten Tag im selben Chat weitermachen.

### Schritt B · Mimiken (im selben Chat)

Jede Mimik wird **vom neutralen Bild aus** bearbeitet, nie von einer anderen Mimik aus.
Sonst driften Gesicht und Bildausschnitt.

| Datei | Prompt |
|---|---|
| `spricht` | `Edit the last image only minimally: identical framing, pose, size, position, clothes, colors and background, pixel-aligned. Change ONLY the mouth: open mid-speech, as if saying "ah", friendly. Everything else must stay exactly the same.` |
| `freut` | `Now go back to the neutral reference image (mouth closed) and edit it minimally the same way, identical framing, pose, clothes and background. Change ONLY the face: a big warm happy smile with visible teeth, eyes slightly squinting with joy.` |
| `neugierig` | `Again from the neutral reference image (mouth closed), minimal edit, identical framing, pose, clothes and background. Change ONLY the face: curious, slightly puzzled expression, one eyebrow raised, small closed-mouth half smile, as if asking "do you remember?".` |
| `enttaeuscht` *(ab Phase 4)* | `Again from the neutral reference image (mouth closed), minimal edit, identical framing, pose, clothes and background. Change ONLY the face: mildly disappointed, eyebrows slightly lowered, small closed-mouth frown, still friendly.` |

**Prüfen, bevor es weitergeht:** Die Bilder übereinanderlegen. Kopf, Schultern und Kleidung
müssen deckungsgleich sein, sonst springt die Figur beim Sprechen. Wenn nicht: dieselbe
Anweisung nochmal, mit „pixel-aligned with the neutral image“.

### Schritt C · Herunterladen

Gemini blockiert direkte Downloads per Skript, das Zeichnen auf eine Canvas geht aber. Pro
Aufruf klappt nur ein Download. `k` zählt von den letzten vier großen Bildern im Chat
(0 = ältestes):

```js
window.__dl = async (k, name) => {
  const im = [...document.querySelectorAll('img')].filter(i => i.naturalWidth > 400).slice(-4)[k];
  const c = document.createElement('canvas');
  c.width = im.naturalWidth; c.height = im.naturalHeight;
  c.getContext('2d').drawImage(im, 0, 0);
  const b = await new Promise(r => c.toBlob(r, 'image/png'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = name + '.png';
  document.body.append(a); a.click(); a.remove();
  return name;
};
await __dl(0, 'sophie-neutral')
```

Die Dateien landen in `~/Downloads`. Dateinamen: `<id>-<mimik>.png`. Die `<id>` ist die
Figuren-ID aus `src/content/world.json` (z. B. `frau-berger`).

### Schritt D · Freistellen und ablegen

```bash
id=sophie
mkdir -p design-assets/raw/$id
mv ~/Downloads/$id-*.png design-assets/raw/$id/
npm run assets:scene -- $id
```

Das Skript (`scripts/scene-assets.mjs`) stellt mit Apple Vision frei, verkleinert auf 640 px
Breite und schreibt WebP nach `public/assets/people/<id>/` (Emre: ~40 KB pro Mimik). Es meldet
mit ⚠︎, wenn eine Datei über dem Budget liegt (Figur 120 KB, Szene 200 KB). Unveränderte
Bilder überspringt es; `--force` macht alles neu. Die Originale bleiben in `design-assets/raw/`.

**Farben angleichen (automatisch):** Gemini färbt bei jeder Bearbeitung das ganze Bild minimal
um. Bei Emre war das Shirt in „spricht“ 2–4 Farbstufen dunkler, deshalb blinkte es beim
Sprechen. Das Skript nimmt darum das **neutrale Bild als Master**:

- Aus jeder Mimik übernimmt es nur das Gesicht. Gefunden wird es dort, wo sich die Bilder
  unterscheiden, als weiche Ellipse in der oberen Bildhälfte.
- Den Hautton des Gesichts verschiebt es auf den Master.
- Alle Mimiken bekommen die Freistell-Maske des Masters
  (`scripts/portrait-harmonize.mjs`).

Außerhalb des Gesichts sind die Bilder danach pixelgleich. Die Ausgabe nennt pro Mimik Größe
und Lage des Gesichts und die Farbkorrektur. Wenn dort „kein Unterschied gefunden“ steht oder
das Gesicht ungewöhnlich groß ist, die Mimik neu erzeugen. Deshalb muss jede Figur ein
`<id>-neutral.png` haben.

**Kopf-Ausschnitt prüfen.** Der Wiedersehen-Screen (`Reunion` in `Celebrations.jsx`) schneidet
den Kopf als runden Punkt aus dem Porträt. Er geht davon aus, dass das Gesicht wie bei Emre bei
etwa 51 % Breite und 23 % Höhe liegt (`FACE`). Bei einer neuen Figur einmal ansehen; sitzt der
Kopf deutlich anders, das Bild mit dem Grundprompt neu erzeugen statt `FACE` zu ändern.

---

## 3. Ablauf für einen neuen Ort

Ein Ort besteht aus **drei Ebenen**: hinten (alles ohne Vordergrund), dazwischen die Figur,
vorne (Tisch, Theke, Kisten, freigestellt). So verschwindet die Figur glaubhaft hinter dem
Vordergrund.

### Schritt A · Volle Szene

Neuer Chat, `flohmarkt.png` hochladen, dann:

```text
Create an image. The attached image shows the exact art style and camera of my app (bold flat
vector illustration, clean geometric shapes, thick rounded forms, flat bright colors with one
soft shade per shape, no outlines, warm sunny light). Use exactly this style and camera, but a
different place:

<ORT>, seen from the front at eye level, completely empty: no people, no animals. Leave the
middle area free and calm (a character will be placed there later). <VORDERGRUND> runs across
the lower third. Soft, slightly simplified background. Portrait format 3:4. No text, no signs
with letters.
```

**Muster für Ort und Vordergrund:**

- **Ort:** *a cozy corner café on a small town square, big window, plants, a chalkboard
  without writing*
- **Vordergrund:** *the wooden café counter with a coffee machine and a few cups*

### Schritt B · Hintergrund ohne Vordergrund (im selben Chat)

```text
Edit the last image minimally: keep framing, perspective, colors and everything in the upper
two thirds exactly the same, but remove <VORDERGRUND> in the lower part. Fill that area
naturally with the continuing floor/ground in the same flat style. Nothing else changes.
```

### Schritt C · Ebenen erzeugen

```bash
ort=cafe
mv ~/Downloads/$ort.png ~/Downloads/$ort-hinten.png design-assets/raw/scenes/
npm run assets:scene -- $ort
```

Ergebnis: `public/assets/scenes/<ort>-hinten.webp` (Hintergrund) und
`public/assets/scenes/<ort>-vorne.webp` (Vordergrund, von Vision aus der vollen Szene
freigestellt).

**Prüfen:** Vision erwischt manchmal zu viel, etwa einen Baum oder einen Schirm. Die Probe
zeigt das Ergebnis auf Magenta:

```bash
ffmpeg -loglevel error -y -f lavfi -i color=c=0xFF00FF:s=896x1200 \
  -i public/assets/scenes/$ort-vorne.webp -filter_complex "[0][1]overlay,scale=448:-1" \
  -frames:v 1 /tmp/vorne-check.png
```

Wenn zu viel freigestellt ist, den Vordergrund im Prompt von Schritt A deutlicher vom Rest
trennen und neu erzeugen.

### Schritt D · Figur einpassen

Probe als Bild, bevor es in die App kommt. Beim Flohmarkt passte Emre mit 640 px Breite bei
x = 128, y = 330:

```bash
ffmpeg -loglevel error -y -i public/assets/scenes/$ort-hinten.webp \
  -i public/assets/people/<id>/<id>-neutral.webp -i public/assets/scenes/$ort-vorne.webp \
  -filter_complex "[1]scale=640:-1[e];[0][e]overlay=128:330[a];[a][2]overlay,scale=448:-1" \
  -frames:v 1 /tmp/ebenen-check.png
```

Die gefundenen Werte trägt man als Anteile in `world.json` beim Ort unter `scene.stand` ein,
also Mitte x und Breite relativ zur Bildbreite, Oberkante y relativ zur Bildhöhe. Für den Flohmarkt: `x 0.5, y 0.275, w 0.71`.

---

## 3b. Die Weltkarte

Eine kleine Stadt von oben, ein Bild für alle Stufen. Neuer Chat nur mit Text (Prompt im Chat
https://gemini.google.com/app/4adc6555e0201e76). Kern: *portrait 3:4, small compact town seen
almost straight from above with a slight tilt, like a classic top-down town map in a role-playing
game; enclosed by a thick ring of forest; simple grid of grey streets with white crosswalks;
paved blocks; small park with fountain in the centre*, dann die Orte grob von unten nach oben.
Änderungen danach immer im selben Chat mit „keep everything exactly the same“, so bleibt der
Aufbau. Gemini zeichnet hier feine Konturen, auch wenn man es verbietet; akzeptiert. Farben
danach lokal anheben (Sättigung ×1,45, Helligkeit ×1,06, Kontrast ×1,06), dann passt die Karte
zu Flohmarkt und Figuren. Schrift auf Schildern taucht immer wieder auf: lokal mit der
Wandfarbe übermalen. Für die App auf 2× hochrechnen (Lanczos, leichtes Nachschärfen).

**Herunterladen im eingebauten Browser von Claude:** Downloads und Einfügen aus der
Zwischenablage gehen dort nicht, und Gemini blockiert lokale Bilder. Was geht: das Bild per
Skript bildschirmfüllend in Originalgröße einblenden (Breite = 768 / (800 / innerWidth) CSS-px)
und mit dem Zoom-Bildschirmfoto (PNG, verlustfrei, Maßstab 1, sonst wird die Datei klein
gespeichert) in Kacheln abholen, dann zusammensetzen.

---

## 4. Was schiefgehen kann

- **Stil driftet** (plötzlich Konturen, 3D-Schattierung, zu realistisch): Satz anhängen:
  `Keep the exact flat style of the attached reference: no outlines, no gradients, no 3D shading.`
- **Shirt oder Haut blinken beim Sprechen:** sollte nicht mehr vorkommen, das Skript gleicht an
  (siehe Schritt 2D). Prüfen: `npm run assets:scene -- <id> --force` und die Ausgabe lesen.
- **Gesicht ändert sich bei Mimiken:** Mimik immer vom neutralen Bild aus anfordern, siehe
  Schritt 2B.
- **Gemini sagt „unusual traffic“ oder zeigt ein CAPTCHA:** Das CAPTCHA löst immer der
  Nutzer selbst. Danach weitermachen, am besten mit Pausen zwischen den Bildern.
- **Tageslimit erreicht:** Am nächsten Tag im selben Chat weitermachen. Der Chat hält den Stil
  besser als ein neuer.
- **Zu viele Figuren an einem Ort:** In der Szene stehen nur die, die im Gespräch vorkommen.
  Die anderen tauchen nur auf der Karte auf.
