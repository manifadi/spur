import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const content = join(dirname(fileURLToPath(import.meta.url)), '../src/content');
const load = (sub) => {
  const dir = join(content, sub);
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8'))) : [];
};
export const loadChapters = () => load('chapters');
/** Merksachen aller Kapitel: { gesprächId: [...] } */
export const loadFacts = () => Object.assign({}, ...load('facts'));
/** Lebensstränge der engen Freunde, eine Datei je Figur. */
export const loadLeben = () => load('leben');
