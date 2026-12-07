// Macht aus den Gemini-Rohbildern die kleinen Dateien für die App (Ablauf: design-assets/STIL.md).
//
//   design-assets/raw/<figur>/<figur>-<mimik>.png  → public/assets/people/<figur>/<figur>-<mimik>.webp
//                                                     (freigestellt)
//   design-assets/raw/scenes/<ort>.png              → public/assets/scenes/<ort>-vorne.webp
//                                                     (nur der Vordergrund, freigestellt)
//   design-assets/raw/scenes/<ort>-hinten.png       → public/assets/scenes/<ort>-hinten.webp
//
// Aufruf: npm run assets:scene              alles, was sich geändert hat
//         npm run assets:scene -- emre cafe nur diese Figuren/Orte
//         npm run assets:scene -- --force   alles neu
//
// Freistellen läuft über Apples Vision (scripts/cutout.swift), also nur auf dem Mac.
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { harmonizePortraits } from './portrait-harmonize.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const raw = join(root, 'design-assets/raw');
const pub = join(root, 'public/assets');
const tmp = join(tmpdir(), 'spur-cutout');
mkdirSync(tmp, { recursive: true });

const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.filter((a) => !a.startsWith('--'));
const wanted = (name) => only.length === 0 || only.includes(name);

// Figuren stehen in der Szene ~300 CSS-px breit, 640 px reichen für scharfe Handys.
// Szenen füllen die Breite (390 CSS-px), 896 px ist die Originalbreite von Gemini.
const PERSON = { width: 640, quality: 82, budget: 120 };
const SCENE = { width: 896, quality: 80, budget: 200 };

const fresh = (src, out) => !force && existsSync(out) && statSync(out).mtimeMs > statSync(src).mtimeMs;

function cutout(src) {
  const out = join(tmp, basename(src));
  execFileSync('swift', [join(root, 'scripts/cutout.swift'), src, out], { stdio: 'pipe' });
  return out;
}

const report = [];
async function write(input, out, { width, quality, budget }) {
  mkdirSync(dirname(out), { recursive: true });
  const info = await sharp(input)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, alphaQuality: 90, effort: 6, smartSubsample: true })
    .toFile(out);
  const kb = Math.round(info.size / 1024);
  report.push(`${kb > budget ? '⚠︎' : '✓'} ${out.replace(root + '/', '')}  ${info.width}×${info.height}  ${kb} KB${kb > budget ? `  (über ${budget} KB)` : ''}`);
  // Alte PNG/JPG-Fassung derselben Datei entfernen, damit sie nicht mitgecacht wird.
  for (const ext of ['.png', '.jpg']) rmSync(out.replace(/\.webp$/, ext), { force: true });
}

if (!existsSync(raw)) { console.log('Keine Rohbilder in design-assets/raw/'); process.exit(0); }

for (const dir of readdirSync(raw, { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const files = readdirSync(join(raw, dir.name)).filter((f) => f.endsWith('.png'));

  if (dir.name === 'scenes') {
    for (const f of files) {
      const src = join(raw, 'scenes', f);
      const name = f.replace(/\.png$/, '');
      if (name.endsWith('-hinten')) {
        if (!wanted(name.replace(/-hinten$/, ''))) continue;
        const out = join(pub, 'scenes', `${name}.webp`);
        if (!fresh(src, out)) await write(src, out, SCENE);
      } else if (name.endsWith('-vorne')) {
        // Fertiger Vordergrund (scripts/vorne-diff.py), ersetzt die Vision-Maske.
        if (!wanted(name.replace(/-vorne$/, ''))) continue;
        const out = join(pub, 'scenes', `${name}.webp`);
        if (!fresh(src, out)) await write(src, out, SCENE);
      } else {
        if (!wanted(name)) continue;
        if (files.includes(`${name}-vorne.png`)) continue;
        const out = join(pub, 'scenes', `${name}-vorne.webp`);
        if (!fresh(src, out)) await write(cutout(src), out, SCENE);
      }
    }
    continue;
  }

  if (!wanted(dir.name)) continue;
  // Figuren: neutral ist der Master; die anderen Mimiken übernehmen nur ihr Gesicht und die
  // Freistell-Maske von neutral (scripts/portrait-harmonize.mjs). Ändert sich ein Bild, wird
  // die ganze Figur neu gebaut.
  const id = dir.name;
  const src = (f) => join(raw, id, f);
  const out = (f) => join(pub, 'people', id, f.replace(/\.png$/, '.webp'));
  const master = files.find((f) => f.endsWith('-neutral.png'));
  if (!master) {
    for (const f of files) if (!fresh(src(f), out(f))) await write(cutout(src(f)), out(f), PERSON);
    continue;
  }
  const newest = Math.max(...files.map((f) => statSync(src(f)).mtimeMs));
  if (!force && files.every((f) => existsSync(out(f)) && statSync(out(f)).mtimeMs > newest)) continue;
  const variants = Object.fromEntries(files.filter((f) => f !== master).map((f) => [f, src(f)]));
  const { images, notes } = await harmonizePortraits(src(master), cutout(src(master)), variants);
  await write(images.neutral, out(master), PERSON);
  for (const f of Object.keys(variants)) await write(images[f], out(f), PERSON);
  report.push(...notes.map((n) => `  ${id}/${n}`));
}

console.log(report.length ? report.join('\n') : 'Alles aktuell, nichts zu tun.');
