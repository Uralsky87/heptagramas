import catalog from '../data/diaris-ca-v1.json';

export type CatalanBoard = typeof catalog[number];
export const catalanBoards = catalog;

const foldedCharacters: Record<string, string> = {
  à: 'a', è: 'e', é: 'e', í: 'i', ï: 'i', ò: 'o', ó: 'o', ú: 'u', ü: 'u', '·': '',
};
export function catalanKey(word: string) {
  return word.normalize('NFC').toLowerCase().replace(/[àèéíïòóúü·]/g, c => foldedCharacters[c]);
}

export function solveCatalan(forms: string[], board: CatalanBoard) {
  const allowed = new Set([board.center, ...board.outer]);
  const matches = new Map<string, string[]>();
  for (const form of forms) {
    const key = catalanKey(form);
    if (!key.includes(board.center) || !Array.from(key).every(c => allowed.has(c))) continue;
    const spellings = matches.get(key);
    if (spellings) spellings.push(form);
    else matches.set(key, [form]);
  }
  return matches;
}

// Keep this first edition's slots fixed when adding future catalogues.
export function catalanBoardForDate(date: string) {
  const day = Date.parse(date) / 86_400_000;
  const first = Date.UTC(2026, 11, 7) / 86_400_000;
  return catalog[((day - first) % catalog.length + catalog.length) % catalog.length];
}
