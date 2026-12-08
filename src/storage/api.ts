import { forgetStudyRoute } from '../lib/studyVisit';
/**
 * API de almacenamiento con IndexedDB
 * Funciones CRUD para la aplicación
 */

import { writeSave } from './discoveries';
import { openDatabase } from './db';
import type { KVEntry, DailyProgress, ClassicProgress, DailySessionsMap, PlayerStateWithVersion } from './types';
import type { PlayerSettings, PlayerState, ExoticsRunState } from '../types';

// ========================================
// KV Store (key-value genérico)
// ========================================

async function getKV<T>(key: string): Promise<T | null> {
  try {
    const db = await openDatabase();
    const entry = await db.get('kv', key);
    return entry ? entry.value : null;
  } catch (error) {
    console.error(`[Storage] Error al leer key "${key}":`, error);
    return null;
  }
}

async function setKV<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDatabase();
    const entry: KVEntry = {
      key,
      value,
      updatedAt: Date.now(),
    };
    await db.put('kv', entry);
  } catch (error) {
    console.error(`[Storage] Error al guardar key "${key}":`, error);
  }
}

async function deleteKV(key: string): Promise<void> {
  try {
    const db = await openDatabase();
    await db.delete('kv', key);
  } catch (error) {
    console.error(`[Storage] Error al eliminar key "${key}":`, error);
  }
}

// ========================================
// PlayerState
// ========================================

export async function getPlayerState(): Promise<PlayerState | null> {
  return getKV<PlayerState>('playerState');
}

export async function setPlayerState(state: PlayerState): Promise<void> {
  // Asegurar que tenga saveVersion
  const stateWithVersion: PlayerStateWithVersion = {
    ...state,
    saveVersion: 'saveVersion' in state && typeof state.saveVersion === 'number' ? state.saveVersion : 1,
  };
  await setKV('playerState', stateWithVersion);
}

// ========================================
// Settings (genérico, si se necesita separado)
// ========================================

export async function getSettings(): Promise<PlayerSettings | null> {
  return getKV<PlayerSettings>('settings');
}

export async function setSettings(settings: PlayerSettings): Promise<void> {
  await setKV('settings', settings);
}

// ========================================
// ExoticsRunState
// ========================================

export async function getExoticsRunState(): Promise<ExoticsRunState | null> {
  return getKV<ExoticsRunState>('exoticsRunState');
}

export async function setExoticsRunState(run: ExoticsRunState | null): Promise<void> {
  if (run === null) {
    await deleteKV('exoticsRunState');
  } else {
    await setKV('exoticsRunState', run);
  }
}

// ========================================
// DailySessions (compatibilidad)
// ========================================

export async function getDailySessions(): Promise<DailySessionsMap | null> {
  return getKV<DailySessionsMap>('dailySessions');
}

export async function setDailySessions(sessions: DailySessionsMap): Promise<void> {
  await setKV('dailySessions', sessions);
}

// ========================================
// Daily Progress
// ========================================

export async function getDailyProgress(date: string, options: { throwOnError?: boolean } = {}): Promise<DailyProgress | null> {
  try {
    const db = await openDatabase();
    const progress = await db.get('progress_daily', date);
    return progress || null;
  } catch (error) {
    console.error(`[Storage] Error al leer daily progress "${date}":`, error);
    if (options.throwOnError) throw error;
    return null;
  }
}

export async function setDailyProgress(progress: DailyProgress): Promise<void> {
  try {
    const db = await openDatabase();
    await db.put('progress_daily', progress);
  } catch (error) {
    console.error(`[Storage] Error al guardar daily progress:`, error);
  }
}

export async function listDailyProgress(limit?: number): Promise<DailyProgress[]> {
  try {
    const db = await openDatabase();
    const all = await db.getAll('progress_daily');
    
    // Ordenar por fecha descendente
    all.sort((a, b) => b.date.localeCompare(a.date));
    
    if (limit && limit > 0) {
      return all.slice(0, limit);
    }
    
    return all;
  } catch (error) {
    console.error('[Storage] Error al listar daily progress:', error);
    return [];
  }
}

// ========================================
// Classic Progress
// ========================================

export async function getClassicProgress(id: string, options: { throwOnError?: boolean } = {}): Promise<ClassicProgress | null> {
  try {
    const db = await openDatabase();
    const progress = await db.get('progress_classic', id);
    return progress || null;
  } catch (error) {
    console.error(`[Storage] Error al leer classic progress "${id}":`, error);
    if (options.throwOnError) throw error;
    return null;
  }
}

export async function setClassicProgress(progress: ClassicProgress): Promise<void> {
  try {
    const db = await openDatabase();
    await db.put('progress_classic', progress);
  } catch (error) {
    console.error(`[Storage] Error al guardar classic progress:`, error);
  }
}

/** Create a started event without ever replacing a record that already exists. */
export async function createClassicProgressIfMissing(progress: ClassicProgress): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction('progress_classic', 'readwrite');
  try {
    const existing = await tx.store.get(progress.id);
    if (!existing) await tx.store.add(progress);
    await tx.done;
  } catch (error) {
    await tx.done.catch(() => {});
    throw error;
  }
}

export async function listClassicProgress(): Promise<ClassicProgress[]> {
  try {
    const db = await openDatabase();
    const all = await db.getAll('progress_classic');
    
    // Ordenar por última jugada
    all.sort((a, b) => b.lastPlayedAt - a.lastPlayedAt);
    
    return all;
  } catch (error) {
    console.error('[Storage] Error al listar classic progress:', error);
    return [];
  }
}

// ========================================
// Clear All Data
// ========================================

export async function clearAllData(): Promise<void> {
  try {
    await writeSave(async tx => {
      await Promise.all([tx.objectStore('kv').clear(), tx.objectStore('progress_daily').clear(),
        tx.objectStore('progress_classic').clear(), tx.objectStore('discoveries').clear()]);
    });

    forgetStudyRoute();
    console.log('[Storage] ✓ Todos los datos borrados');
  } catch (error) {
    console.error('[Storage] Error al borrar datos:', error);
    throw error;
  }
}
