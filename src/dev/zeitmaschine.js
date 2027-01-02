// „2 Wochen später“ auf Knopfdruck (Testlevel): Statt die Uhr zu verstellen, rutscht der ganze
// Spielstand in die Vergangenheit. Jeder Tag und jeder Zeitpunkt darin wird um `tage` älter.
import { addDays } from '../engine/dates.js';

const TAG = /^\d{4}-\d{2}-\d{2}$/;
const ZEITPUNKT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

export function spaeter(wert, tage) {
  if (typeof wert === 'string') {
    if (TAG.test(wert)) return addDays(wert, -tage);
    if (ZEITPUNKT.test(wert)) { const d = new Date(wert); d.setDate(d.getDate() - tage); return d.toISOString(); }
    return wert;
  }
  if (Array.isArray(wert)) return wert.map((x) => spaeter(x, tage));
  if (wert && typeof wert === 'object') return Object.fromEntries(Object.entries(wert).map(([k, v]) => [k, spaeter(v, tage)]));
  return wert;
}
