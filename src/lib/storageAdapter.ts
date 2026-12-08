/**
 * Capa de compatibilidad - Adaptador entre la API antigua (localStorage) y la nueva (IndexedDB)
 * Mantiene la misma interfaz pero usa IndexedDB por detrás
 * 
 * NOTA: Este adaptador usa un sistema de cache en memoria para mantener compatibilidad
 * con código síncrono existente. Las escrituras son async y se encolan.
 */

import { calculateLevel, calculateSessionXP } from './xpSystem';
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

/**
 * Añade XP al jugador y actualiza el nivel automáticamente
 */
export async function addXP(xpAmount: number): Promise<PlayerState> {
  const state = loadPlayerState();
  state.xpTotal += xpAmount;
  
  await savePlayerState(state);
  return state;
}

/**
 * Actualiza el nivel del jugador
 */
export async function updateLevel(newLevel: number): Promise<void> {
  const state = loadPlayerState();
  state.level = newLevel;
  await savePlayerState(state);
}

// Pilot diaries award session XP and accept each word once across tabs.
export async function recordCatalanDailyWord(date: string, board: Puzzle, word: string) {
  const db = await openDatabase();
  const tx = db.transaction(['progress_daily', 'kv'], 'readwrite');
  const daily = tx.objectStore('progress_daily');
  const kv = tx.objectStore('kv');
  const key = 'ca-' + date;
  const [previous, entry] = await Promise.all([daily.get(key), kv.get('playerState')]);
  if (previous?.puzzleId && previous.puzzleId !== board.id) throw new Error('El tauler desat és diferent.');
  const found: string[] = previous?.foundWords ?? [];
  const total = board.solutionCount ?? 0;
  let earned = 0;
  const player = (entry?.value as PlayerState | undefined) ?? getDefaultPlayerState();
  if (!found.includes(word)) {
    const xp = (words: string[]) => calculateSessionXP(words.length, total,
      words.filter(w => new Set(w).size === 7).length, 'daily').total;
    const before = xp(found);
    found.push(word);
    found.sort();
    earned = xp(found) - before;
    player.xpTotal += earned;
    player.level = calculateLevel(player.xpTotal);
    const now = Date.now();
    await daily.put({ date: key, progressId: 'daily-' + key, puzzleId: board.id, foundWords: found,
      lastPlayedAt: now, totalWords: total, completed: found.length === total });
    await kv.put({ key: 'playerState', value: player, updatedAt: now });
  }
  await tx.done;
  getWindowWithStorageCaches().__playerStateCache = player;
  return { found, earned };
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
