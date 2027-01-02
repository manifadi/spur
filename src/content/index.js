import { buildIndex } from '../engine/content.js';

// Jede JSON-Datei in ./chapters ist ein Kapitel. Neues Kapitel = neue Datei.
const modules = import.meta.glob('./chapters/*.json', { eager: true, import: 'default' });
// Merksachen je Gespräch/Text (mehr Fragen, mehrere Formen), siehe src/engine/facts.js.
const facts = import.meta.glob('./facts/*.json', { eager: true, import: 'default' });

// Lebensstränge der engen Freunde, siehe src/engine/leben.js.
const leben = import.meta.glob('./leben/*.json', { eager: true, import: 'default' });

export const CHAPTERS = Object.values(modules);
export const FACTS = Object.assign({}, ...Object.values(facts));
export const LEBEN = Object.values(leben);
export const INDEX = buildIndex(CHAPTERS, FACTS, LEBEN);
