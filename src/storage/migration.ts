/**
 * Migración de localStorage a IndexedDB
 * Se ejecuta una sola vez al iniciar la app
 */

import type { PlayerState, PuzzleProgress } from '../types';
import { writeSave } from './discoveries';

const MIGRATION_FLAG_KEY = 'heptagramas_migrated_to_idb';

/**
 * Verifica si ya se migró
 */
function isMigrationDone(): boolean {
  return localStorage.getItem(MIGRATION_FLAG_KEY) === 'true';
}

/**
 * Marca la migración como completada
 */
function markMigrationDone(): void {
  localStorage.setItem(MIGRATION_FLAG_KEY, 'true');
}

/**
 * Migra todos los datos de localStorage a IndexedDB
 */
export async function migrateFromLocalStorage(): Promise<void> {
  if (isMigrationDone()) return;
  await writeSave(async tx => {
    const kv = tx.objectStore('kv');
    const keys = [
      ['heptagramas_playerState', 'playerState'], ['exoticsRunState', 'exoticsRunState'],
      ['heptagramas_dailySessions', 'dailySessions'],
    ] as const;
    for (const [legacy, key] of keys) {
      const raw = localStorage.getItem(legacy);
      if (!raw || await kv.getKey(key)) continue;
      const value = JSON.parse(raw);
      if (key === 'playerState') {
        (value as PlayerState).settings.activeFont ||= 'classic';
        value.saveVersion ??= 1;
      }
      await kv.add({ key, value, updatedAt: Date.now() });
    }

    const raw = localStorage.getItem('heptagramas_progressByPuzzleId');
    const records: Record<string, PuzzleProgress> = raw ? JSON.parse(raw) : {};
    const daily = tx.objectStore('progress_daily');
    const classic = tx.objectStore('progress_classic');
    for (const [id, progress] of Object.entries(records)) {
      const common = { foundWords: progress.foundWords ?? [], completed: false,
        lastPlayedAt: progress.lastPlayedAt ? Date.parse(progress.lastPlayedAt) : Date.now() };
      const date = /^daily-((?:(?:es|ca|en)-)?\d{4}-\d{2}-\d{2})$/.exec(id)?.[1];
      if (date) {
        if (!await daily.getKey(date)) await daily.add({ ...common, date, progressId: id });
      } else if (!await classic.getKey(id)) {
        await classic.add({ ...common, id, score: progress.score, superHeptaWords: progress.superHeptaWords,
          startedAt: progress.startedAt ? Date.parse(progress.startedAt) : undefined, exoticLetter: progress.exoticLetter });
      }
    }
  });
  // Keep the sources as a backup. A failed write never marks migration complete.
  markMigrationDone();
}

/**
 * Resetea el flag de migración (para testing)
 */
export function resetMigrationFlag(): void {
  localStorage.removeItem(MIGRATION_FLAG_KEY);
  console.log('[Migration] Flag de migración reseteado');
}
