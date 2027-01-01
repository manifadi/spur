// Deutsche Zahlwörter für kurze Sätze ("Drei Karten sind heute fällig.").
const WORDS = ['null', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];

export function numWord(n) {
  return n >= 0 && n < WORDS.length ? WORDS[n] : String(n);
}

export function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function cards(n) {
  return n === 1 ? 'Karte' : 'Karten';
}

export function days(n) {
  return `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
}

export function daysAgoText(n) {
  if (n <= 0) return 'heute';
  if (n === 1) return 'gestern';
  return `vor ${n} Tagen`;
}

/** Wann man jemanden wiedersieht: "Morgen", "Übermorgen", "In vier Tagen", "In einer Woche". */
export function reunionWhen(n) {
  if (n <= 1) return 'Morgen';
  if (n === 2) return 'Übermorgen';
  if (n === 7) return 'In einer Woche';
  if (n === 14) return 'In zwei Wochen';
  if (n >= 28 && n <= 31) return 'In einem Monat';
  if (n >= 58 && n <= 62) return 'In zwei Monaten';
  const w = ['null', 'einem', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
  return `In ${n < w.length ? w[n] : n} Tagen`;
}
