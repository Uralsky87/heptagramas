/**
 * Capa de compatibilidad - Adaptador entre la API antigua (localStorage) y la nueva (IndexedDB)
 * Mantiene la misma interfaz pero usa IndexedDB por detrás
 * 
 * NOTA: Este adaptador usa un sistema de cache en memoria para mantener compatibilidad
 * con código síncrono existente. Las escrituras son async y se encolan.
 */

import { edition } from './edition';
import { normalizeWord } from './normalizeWord';
import { isSuperHepta } from './validateWord';
import { writeSave, recordDiscovery } from '../storage/discoveries';
import type { Puzzle, PuzzleProgress, PlayerState } from '../types';
import {
  openDatabase,
  clearAllData as clearAllDataDB,
  setPlayerState as setPlayerStateDB,
  getClassicProgress,
  setClassicProgress,
  getDailyProgress,
  setDailyProgress,
} from '../storage';
import type { ClassicProgress, DailyProgress } from '../storage/types';

// Type alias para mantener compatibilidad
export type ProgressByPuzzleId = Record<string, PuzzleProgress>;

// Cache en memoria
const progressCache = new Map<string, PuzzleProgress>();
const writeQueue: Array<() => Promise<void>> = [];
let isProcessingQueue = false;

type WindowWithStorageCaches = Window & {
  __playerStateCache?: PlayerState | null;
  __exoticsRunCache?: unknown;
};

function getWindowWithStorageCaches(): WindowWithStorageCaches {
  return window as WindowWithStorageCaches;
}

export function clearRuntimeCaches(): void {
  progressCache.clear();
  writeQueue.length = 0;
  isProcessingQueue = false;
  activePuzzleIdCache = null;

  const win = getWindowWithStorageCaches();
  win.__playerStateCache = null;
  win.__exoticsRunCache = null;
}

/**
 * Limpia el cache de progreso
 * Útil al cambiar de idioma para forzar recarga desde IndexedDB
 */
export function clearProgressCache(): void {
  console.log('[StorageAdapter] Limpiando caché de progreso');
  progressCache.clear();
}

/**
 * Procesa la cola de escrituras
 */
async function processWriteQueue() {
  if (isProcessingQueue || writeQueue.length === 0) return;
  
  isProcessingQueue = true;
  
  while (writeQueue.length > 0) {
    const write = writeQueue.shift();
    if (write) {
      try {
        await write();
      } catch (error) {
        console.error('[StorageAdapter] Error en escritura:', error);
      }
    }
  }
  
  isProcessingQueue = false;
}

/**
 * Añade una escritura a la cola
 */
function enqueueWrite(writeFn: () => Promise<void>) {
  writeQueue.push(writeFn);
  processWriteQueue();
}

export async function flushPendingWrites(): Promise<void> {
  await processWriteQueue();

  while (isProcessingQueue || writeQueue.length > 0) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

// ========================================
// Progress by Puzzle ID (compatibilidad)
// ========================================

/**
 * Carga el progreso de un puzzle (clásico o diario) - SYNC
 * Usa cache en memoria para respuesta inmediata
 */
export function loadPuzzleProgress(puzzleId: string): PuzzleProgress | null {
  return progressCache.get(puzzleId) || null;
}

/**
 * Guarda el progreso de un puzzle (clásico o diario) - SYNC
 * Actualiza cache y encola escritura async
 */
export function savePuzzleProgress(puzzleId: string, progress: PuzzleProgress, dailyBoardId?: string): void {
  // Actualizar cache inmediatamente
  progressCache.set(puzzleId, progress);
  
  // Encolar escritura async
  enqueueWrite(async () => {
    try {
      // Detectar si es diario
      if (puzzleId.startsWith('daily-')) {
        const langDateMatch = puzzleId.match(/^daily-(es|en|ca)-(\d{4}-\d{2}-\d{2})$/);
        const legacyMatch = puzzleId.match(/^daily-(\d{4}-\d{2}-\d{2})$/);
        if (langDateMatch) {
          const daily: DailyProgress = {
            date: `${langDateMatch[1]}-${langDateMatch[2]}`,
            foundWords: progress.foundWords,
            completed: false,
            lastPlayedAt: new Date(progress.lastPlayedAt).getTime(),
            progressId: puzzleId,
            puzzleId: dailyBoardId,
          };
          await setDailyProgress(daily);
          return;
        }
        if (legacyMatch) {
          const daily: DailyProgress = {
            date: legacyMatch[1],
            foundWords: progress.foundWords,
            completed: false,
            lastPlayedAt: new Date(progress.lastPlayedAt).getTime(),
            progressId: puzzleId,
            puzzleId: dailyBoardId,
          };
          await setDailyProgress(daily);
          return;
        }
      }
      
      // Es clásico
      const classic: ClassicProgress = {
        id: puzzleId,
        foundWords: progress.foundWords,
        completed: false,
        lastPlayedAt: new Date(progress.lastPlayedAt).getTime(),
        score: progress.score,
        superHeptaWords: progress.superHeptaWords,
        startedAt: progress.startedAt ? new Date(progress.startedAt).getTime() : undefined,
        exoticLetter: progress.exoticLetter,
      };
      await setClassicProgress(classic);
    } catch (error) {
      console.error('[StorageAdapter] Error al guardar progreso:', error);
    }
  });
}

/**
 * Precarga el progreso de un puzzle en el cache - ASYNC
 */
export async function preloadPuzzleProgress(puzzleId: string, options: { throwOnError?: boolean } = {}): Promise<void> {
  try {
    progressCache.delete(puzzleId);

    // Detectar si es diario
    if (puzzleId.startsWith('daily-')) {
      const langDateMatch = puzzleId.match(/^daily-(es|en|ca)-(\d{4}-\d{2}-\d{2})$/);
      const legacyMatch = puzzleId.match(/^daily-(\d{4}-\d{2}-\d{2})$/);
      if (langDateMatch) {
        const lang = langDateMatch[1];
        const date = langDateMatch[2];
        let daily = await getDailyProgress(`${lang}-${date}`, options);
        if (!daily && lang === 'es') {
          // Migración: usar progreso legado (sin idioma) para español
          daily = await getDailyProgress(date, options);
        }
        if (daily) {
          const progress: PuzzleProgress = {
            foundWords: daily.foundWords,
            score: 0,
            superHeptaWords: [],
            startedAt: new Date(daily.lastPlayedAt).toISOString(),
            lastPlayedAt: new Date(daily.lastPlayedAt).toISOString(),
          };
          progressCache.set(puzzleId, progress);
        }
        return;
      }
      if (legacyMatch) {
        const daily = await getDailyProgress(legacyMatch[1], options);
        if (daily) {
          const progress: PuzzleProgress = {
            foundWords: daily.foundWords,
            score: 0,
            superHeptaWords: [],
            startedAt: new Date(daily.lastPlayedAt).toISOString(),
            lastPlayedAt: new Date(daily.lastPlayedAt).toISOString(),
          };
          progressCache.set(puzzleId, progress);
        }
        return;
      }
    }
    
    // Es clásico
    const classic = await getClassicProgress(puzzleId, options);
    if (classic) {
      const progress: PuzzleProgress = {
        foundWords: classic.foundWords,
        score: classic.score || 0,
        superHeptaWords: classic.superHeptaWords || [],
        startedAt: classic.startedAt ? new Date(classic.startedAt).toISOString() : new Date(classic.lastPlayedAt).toISOString(),
        lastPlayedAt: new Date(classic.lastPlayedAt).toISOString(),
        exoticLetter: classic.exoticLetter,
      };
      progressCache.set(puzzleId, progress);
    }
  } catch (error) {
    console.error('[StorageAdapter] Error al precargar progreso:', error);
    if (options.throwOnError) throw error;
  }
}

/**
 * Carga todos los progresos (para compatibilidad)
 * NOTA: Esta función es lenta, usar con cuidado
 */
export async function loadAllProgress(): Promise<ProgressByPuzzleId> {
  console.warn('[StorageAdapter] loadAllProgress() es lento con IndexedDB, considerar usar listClassicProgress()');
  
  // Por ahora retornar vacío, las funciones que la usen deberían migrar a la nueva API
  return {};
}

// ========================================
// Player State
// ========================================

/**
 * Carga el estado del jugador (SYNC - usa cache interno)
 */
export function loadPlayerState(): PlayerState {
  // Esta función se llama de forma síncrona, por lo que necesitamos un cache
  const cached = getWindowWithStorageCaches().__playerStateCache;
  if (cached) {
    return cached;
  }
  
  // Si no hay cache, retornar default
  return getDefaultPlayerState();
}

/**
 * Guarda el estado del jugador (ASYNC)
 */
export async function savePlayerState(state: PlayerState): Promise<void> {
  getWindowWithStorageCaches().__playerStateCache = state;

  try {
    await setPlayerStateDB(state);
  } catch (err) {
    console.error('Error guardando estado del jugador:', err);
  }
}

export async function saveSoundPreference(enabled: boolean) {
  const player = await writeSave(async tx => {
    const kv = tx.objectStore('kv');
    const entry = await kv.get('playerState');
    const state = (entry?.value as PlayerState | undefined) ?? getDefaultPlayerState();
    state.settings = { ...state.settings, soundEnabled: enabled };
    await kv.put({ key: 'playerState', value: state, updatedAt: Date.now() });
    return state;
  });
  getWindowWithStorageCaches().__playerStateCache = player;
}

export async function recordPuzzleWord(progressId: string, board: Puzzle, input: string) {
  const word = normalizeWord(input);
  const result = await writeSave(async tx => {
    const now = Date.now();
    const daily = tx.objectStore('progress_daily');
    const classic = tx.objectStore('progress_classic');
    const match = /^daily-((?:(?:es|ca|en)-)?\d{4}-\d{2}-\d{2})$/.exec(progressId);
    const date = match?.[1];
    let savedDay = date ? await daily.get(date) : undefined;
    let alias: DailyProgress | undefined;
    if (date && edition === 'es' && /^(?:es-)?\d{4}-/.test(date)) {
      alias = await daily.get(date.startsWith('es-') ? date.slice(3) : 'es-' + date);
      if (alias?.puzzleId && alias.puzzleId !== board.id) alias = undefined;
    }
    const previous = date ? undefined : await classic.get(progressId);
    if (savedDay?.puzzleId && savedDay.puzzleId !== board.id) throw new Error('Saved board changed');
    const found = [...new Set([...(savedDay?.foundWords ?? previous?.foundWords ?? []), ...(alias?.foundWords ?? [])])];
    savedDay ??= alias;
    const { outcome, promotion } = await recordDiscovery(tx, word, found);
    const supers = previous?.superHeptaWords ?? found.filter(w => isSuperHepta(w, board));
    if (outcome !== 'duplicate-in-game') {
      found.push(word);
      found.sort();
      if (isSuperHepta(word, board) && !supers.includes(word)) supers.push(word);
      if (date) {
        const total = board.solutionCount ?? 0;
        await daily.put({ completed: false, ...savedDay, date, progressId, puzzleId: board.id, foundWords: found,
          lastPlayedAt: now, ...(edition === 'ca' ? { totalWords: total, completed: found.length === total } : {}) });
      } else {
        await classic.put({ completed: false, startedAt: now, score: 0, ...previous, id: progressId,
          foundWords: found, superHeptaWords: supers, lastPlayedAt: now });
      }
    }
    const lastPlayedAt = outcome === 'duplicate-in-game' ? (previous?.lastPlayedAt ?? savedDay?.lastPlayedAt ?? now) : now;
    const progress: PuzzleProgress = {
      foundWords: found, superHeptaWords: supers, score: previous?.score ?? 0,
      startedAt: new Date(previous?.startedAt ?? lastPlayedAt).toISOString(),
      lastPlayedAt: new Date(lastPlayedAt).toISOString(), exoticLetter: previous?.exoticLetter,
    };
    return { found, supers, outcome, promotion, progress };
  });
  progressCache.set(progressId, result.progress);
  return result;
}

// Gifts modify one field, so a concurrent word submission can never be overwritten by a UI snapshot.
export async function saveEventLetter(id: string, letter: string) {
  const db = await openDatabase();
  const tx = db.transaction('progress_classic', 'readwrite');
  const saved = await tx.store.get(id);
  if (!saved) throw new Error('Missing event progress');
  await tx.store.put({ ...saved, exoticLetter: letter, lastPlayedAt: Date.now() });
  await tx.done;
  const cached = progressCache.get(id);
  if (cached) progressCache.set(id, { ...cached, exoticLetter: letter });
}

function getDefaultPlayerState(): PlayerState {
  return {
    xpTotal: 0,
    level: 1,
    cosmeticsUnlocked: [],
    settings: {
      soundEnabled: true,
      activeTheme: 'default',
      activeFont: 'classic',
    },
  };
}

// ========================================
// Active Puzzle ID (mantener en memoria/cache por ahora)
// ========================================

let activePuzzleIdCache: string | null = null;

export function saveActivePuzzleId(puzzleId: string): void {
  activePuzzleIdCache = puzzleId;
}

export function loadActivePuzzleId(): string | null {
  return activePuzzleIdCache;
}

// ========================================
// Funciones de compatibilidad (deprecated)
// ========================================

/** @deprecated Use loadActivePuzzleId() */
export function loadCurrentPuzzleId(): string | null {
  return loadActivePuzzleId();
}

/** @deprecated Use saveActivePuzzleId() */
export function saveCurrentPuzzleId(puzzleId: string): void {
  saveActivePuzzleId(puzzleId);
}

/** @deprecated Use loadPlayerState() */
export function loadSettings() {
  const playerState = loadPlayerState();
  return playerState.settings;
}

/** @deprecated Use savePlayerState() */
export async function saveSettings(settings: { soundEnabled: boolean }): Promise<void> {
  const playerState = loadPlayerState();
  playerState.settings.soundEnabled = settings.soundEnabled;
  if (!playerState.settings.activeTheme) {
    playerState.settings.activeTheme = 'default';
  }
  if (!playerState.settings.activeFont) {
    playerState.settings.activeFont = 'classic';
  }
  await savePlayerState(playerState);
}

// ========================================
// Utilidades
// ========================================

export async function clearAllData(): Promise<void> {
  await clearAllDataDB();
  clearRuntimeCaches();
}
