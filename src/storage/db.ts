/**
 * Configuración y apertura de IndexedDB
 */

import { openDB, type IDBPDatabase } from 'idb';
import { isCatalan } from '../lib/edition';
import type { KVEntry, DailyProgress, ClassicProgress, Discovery, DailySessionsMap } from './types';

const DB_NAME = isCatalan ? 'palabrarium-ca' : 'heptagramas-db';
const DB_VERSION = isCatalan ? 3 : 2;

export interface HeptagramasDB {
  discoveries: { key: string; value: Discovery };
  days: {
    key: string;
    value: { date: string; boardId: string; found: string[]; xp: number };
  };
  kv: {
    key: string;
    value: KVEntry;
  };
  progress_daily: {
    key: string;
    value: DailyProgress;
  };
  progress_classic: {
    key: string;
    value: ClassicProgress;
  };
}

let dbInstance: IDBPDatabase<HeptagramasDB> | null = null;

/**
 * Abre la base de datos IndexedDB
 * Crea los object stores si no existen
 */
export async function openDatabase(): Promise<IDBPDatabase<HeptagramasDB>> {
  if (dbInstance) {
    return dbInstance;
  }

  dbInstance = await openDB<HeptagramasDB>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion, newVersion, tx) {
      console.log(`[DB] Actualizando de versión ${oldVersion} a ${newVersion}`);

      // Object store: kv (key-value genérico)
      if (!db.objectStoreNames.contains('kv')) {
        db.createObjectStore('kv', { keyPath: 'key' });
        console.log('[DB] ✓ Object store "kv" creado');
      }

      // Object store: progress_daily
      if (!db.objectStoreNames.contains('progress_daily')) {
        db.createObjectStore('progress_daily', { keyPath: 'date' });
        console.log('[DB] ✓ Object store "progress_daily" creado');
      }

      // Object store: progress_classic
      if (!db.objectStoreNames.contains('progress_classic')) {
        db.createObjectStore('progress_classic', { keyPath: 'id' });
        console.log('[DB] ✓ Object store "progress_classic" creado');
      }
      if (!db.objectStoreNames.contains('discoveries')) {
        db.createObjectStore('discoveries', { keyPath: 'word' });
      }
      // Convert the pilot diary inside the version-change transaction. A failed
      // upgrade rolls back both the schema and the converted records.
      if (isCatalan && oldVersion === 1 && db.objectStoreNames.contains('days')) {
        void (async () => {
          const records = await tx.objectStore('days').getAll();
          const sessions: DailySessionsMap = {};
          // The pilot stored experience per day and had no persisted player level.
          let xpTotal = 0;
          for (const day of records) {
            const date = 'ca-' + day.date;
            const progressId = 'daily-' + date;
            sessions[date] = { dateKey: day.date, puzzleId: day.boardId, progressId };
            await tx.objectStore('progress_daily').put({
              date, progressId, puzzleId: day.boardId, foundWords: day.found,
              lastPlayedAt: Date.parse(day.date), completed: false,
            });
            xpTotal += day.xp;
          }
          const kv = tx.objectStore('kv');
          await kv.put({ key: 'dailySessions', value: sessions, updatedAt: Date.now() });
          await kv.put({ key: 'playerState', updatedAt: Date.now(), value: {
            xpTotal, level: 1, cosmeticsUnlocked: [],
            settings: { soundEnabled: true, activeTheme: 'default', activeFont: 'classic' },
          } });
          db.deleteObjectStore('days');
        })().catch(() => tx.abort());
      }
    },
    blocked() {
      console.warn('[DB] Conexión bloqueada. Otra pestaña tiene la DB abierta.');
    },
    blocking() {
      console.warn('[DB] Esta pestaña está bloqueando la actualización de la DB.');
    },
  });

  console.log('[DB] ✓ Base de datos abierta:', DB_NAME);
  return dbInstance;
}

/**
 * Cierra la conexión a la base de datos
 */
export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    console.log('[DB] ✓ Base de datos cerrada');
  }
}
