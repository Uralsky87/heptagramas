import { openDB, type DBSchema } from 'idb';
import { calculateSessionXP } from './xpSystem';
import type { CatalanBoard } from './catalanLexicon';

export interface CatalanDay {
  date: string;
  boardId: string;
  found: string[];
  xp: number;
}
interface CatalanDB extends DBSchema {
  days: { key: string; value: CatalanDay };
}
function openCatalanDB() {
  return openDB<CatalanDB>('palabrarium-ca', 1, {
    upgrade(db) { db.createObjectStore('days', { keyPath: 'date' }); },
  });
}
let database: ReturnType<typeof openCatalanDB> | undefined;
function getDB() {
  database ??= openCatalanDB().catch(error => { database = undefined; throw error; });
  return database;
}
export async function readCatalanDays() {
  return (await getDB()).getAll('days');
}
export async function recordCatalanWord(date: string, board: CatalanBoard, key: string) {
  const tx = (await getDB()).transaction('days', 'readwrite');
  const saved = await tx.store.get(date);
  if (saved && saved.boardId !== board.id) throw new Error('El tauler desat és diferent');
  const day = saved ?? { date, boardId: board.id, found: [], xp: 0 };
  const previous = day.xp;
  if (!day.found.includes(key)) {
    day.found.push(key);
    const superHeptas = day.found.filter(word => new Set(word).size === 7).length;
    day.xp = calculateSessionXP(day.found.length, board.solutionCount, superHeptas, 'daily').total;
    await tx.store.put(day);
  }
  await tx.done;
  return { day, earned: day.xp - previous };
}
