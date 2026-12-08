import type { IDBPTransaction } from 'idb';
import { getPalabrariumRank, type PalabrariumRank } from '../lib/palabrariumRanks';
import { edition } from '../lib/edition';
import { normalizeWord } from '../lib/normalizeWord';
import type { ExoticsRunState } from '../types';
import { openDatabase, type HeptagramasDB } from './db';
import type { ClassicProgress, DailyProgress, Discovery, DiscoveryStats } from './types';

export const saveStores = ['kv', 'progress_daily', 'progress_classic', 'discoveries'] as const;
export type SaveTransaction = IDBPTransaction<HeptagramasDB, typeof saveStores, 'readwrite'>;
export type WordOutcome = 'new-discovery' | 'known-discovery' | 'duplicate-in-game';
const statsKey = 'discoveryStats';

export async function writeSave<T>(operation: (tx: SaveTransaction) => Promise<T>): Promise<T> {
  const db = await openDatabase();
  const tx = db.transaction(saveStores, 'readwrite');
  try {
    const result = await operation(tx);
    await tx.done;
    return result;
  } catch (error) {
    try { tx.abort(); } catch { /* The browser may already have aborted. */ }
    await tx.done.catch(() => {});
    throw error;
  }
}

// A dated ES record can exist both with and without the edition prefix.
// Keep two proven different boards separate, but count overlapping legacy aliases once.
export function historicalDiscoveries(days: DailyProgress[], classics: ClassicProgress[], run?: ExoticsRunState | null) {
  const counts = new Map<string, number>();
  function countGame(words: string[]) {
    for (const word of new Set(words.map(normalizeWord))) {
      if (word) counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  const byDate = new Map<string, DailyProgress[]>();
  for (const day of days) {
    const date = day.date.replace(new RegExp('^' + edition + '-'), '');
    const records = byDate.get(date) ?? [];
    records.push(day);
    byDate.set(date, records);
  }
  for (const records of byDate.values()) {
    const boards = new Set(records.map(r => r.puzzleId).filter(Boolean));
    if (boards.size <= 1) countGame(records.flatMap(r => r.foundWords));
    else for (const record of records) countGame(record.foundWords);
  }
  for (const record of classics) countGame(record.foundWords);
  if (run) countGame([...(run.foundWordsAll ?? []), ...(run.foundWords ?? [])]);
  return [...counts].map(([word, acceptedCount]) => ({ word, acceptedCount }));
}

export async function restoreDiscoveries(tx: SaveTransaction, records: Discovery[]) {
  const store = tx.objectStore('discoveries');
  const stats: DiscoveryStats = { distinctWords: records.length, totalAccepted: 0 };
  for (const record of records) {
    if (!record.word || normalizeWord(record.word) !== record.word || !Number.isSafeInteger(record.acceptedCount)
      || record.acceptedCount < 1) throw new Error('Invalid discovery record');
    stats.totalAccepted += record.acceptedCount;
    if (!Number.isSafeInteger(stats.totalAccepted)) throw new Error('Invalid discovery count');
  }
  // Queue bounded batches within the same transaction for large historical collections.
  for (let start = 0; start < records.length; start += 512) {
    await Promise.all(records.slice(start, start + 512).map(record => store.add(record)));
  }
  await tx.objectStore('kv').put({ key: statsKey, value: stats, updatedAt: Date.now() });
  return stats;
}

async function ensureStats(tx: SaveTransaction): Promise<DiscoveryStats> {
  const kv = tx.objectStore('kv');
  const existing = await kv.get(statsKey);
  if (existing) return existing.value as DiscoveryStats;
  const [days, classics, run] = await Promise.all([
    tx.objectStore('progress_daily').getAll(), tx.objectStore('progress_classic').getAll(), kv.get('exoticsRunState'),
  ]);
  return restoreDiscoveries(tx, historicalDiscoveries(days, classics, run?.value as ExoticsRunState | undefined));
}

export function migrateDiscoveries() {
  return writeSave(ensureStats);
}

// Call before adding the word to the game's persisted list, inside the same transaction.
export async function recordDiscovery(tx: SaveTransaction, word: string, found: string[]): Promise<{ outcome: WordOutcome; promotion: PalabrariumRank | null }> {
  const stats = await ensureStats(tx);
  const key = normalizeWord(word);
  if (!key) throw new Error('Empty discovery key');
  if (found.some(w => normalizeWord(w) === key)) return { outcome: 'duplicate-in-game', promotion: null };
  const store = tx.objectStore('discoveries');
  const previous = await store.get(key);
  if (stats.totalAccepted >= Number.MAX_SAFE_INTEGER) throw new Error('Discovery count exceeded');
  await store.put({ word: key, acceptedCount: (previous?.acceptedCount ?? 0) + 1 });
  const distinctWords = stats.distinctWords + (previous ? 0 : 1);
  await tx.objectStore('kv').put({ key: statsKey, updatedAt: Date.now(), value: {
    distinctWords, totalAccepted: stats.totalAccepted + 1,
  } });
  const promotion = previous ? null : getPalabrariumRank(stats.distinctWords).next;
  return { outcome: previous ? 'known-discovery' : 'new-discovery',
    promotion: promotion?.threshold === distinctWords ? promotion : null };
}

export async function getDiscoveryStats(): Promise<DiscoveryStats> {
  const db = await openDatabase();
  const entry = await db.get('kv', statsKey);
  return entry ? entry.value as DiscoveryStats : migrateDiscoveries();
}

export async function listDiscoveries(): Promise<Discovery[]> {
  await getDiscoveryStats();
  return (await openDatabase()).getAll('discoveries');
}
