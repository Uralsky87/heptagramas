import { isCatalan } from './edition';
import type { ExoticsRunState } from '../types';
import { openDatabase } from '../storage/db';
import { writeSave, recordDiscovery, type SaveTransaction } from '../storage/discoveries';
import { scoreExoticWord, validOnExoticBoard } from './exoticWord';
import { normalizeWord } from './normalizeWord';

type WindowWithExoticsCache = Window & {
  __exoticsRunCache?: ExoticsRunState | null;
};

function getWindowWithExoticsCache(): WindowWithExoticsCache {
  return window as WindowWithExoticsCache;
}

/**
 * Cargar el estado de la run activa de exóticos (si existe)
 */
export function loadExoticsRun(): ExoticsRunState | null {
  // Usar cache sincrónico
  const cached = getWindowWithExoticsCache().__exoticsRunCache;
  if (cached !== undefined) {
    return cached;
  }
  return null;
}

/**
 * Precarga el estado de exóticos desde IndexedDB - ASYNC
 */
function readRun(value: unknown): ExoticsRunState | null {
  if (!value) return null;
  const state = value as ExoticsRunState;
  if (!state.runId || !state.puzzle || !Array.isArray(state.foundWordsAll ?? state.foundWords)) throw new Error('Invalid exotic save');
  const words = [...new Set([...(state.foundWordsAll ?? []), ...(state.foundWords ?? [])])];
  return {
    ...state, foundWords: words, foundWordsAll: words,
    statsUnlocked: { ...{ byStartLetter: false, lengthHint: false }, ...state.statsUnlocked },
    uiState: { ...{ lengthHintExpanded: false, byStartLetterExpanded: true, runPanelMinimized: false }, ...state.uiState },
  };
}

function cacheRun(state: ExoticsRunState | null) {
  getWindowWithExoticsCache().__exoticsRunCache = state;
  return state;
}

export async function preloadExoticsRun() {
  const db = await openDatabase();
  return cacheRun(readRun((await db.get('kv', 'exoticsRunState'))?.value));
}

async function currentRun(tx: SaveTransaction) {
  return readRun((await tx.objectStore('kv').get('exoticsRunState'))?.value);
}

async function putRun(tx: SaveTransaction, state: ExoticsRunState) {
  const next = { ...state, revision: (state.revision ?? 0) + 1 };
  await tx.objectStore('kv').put({ key: 'exoticsRunState', value: next, updatedAt: Date.now() });
  return next;
}

// Abilities, panel state and replacement boards must not overwrite a newer word or resurrect a finished run.
export async function saveExoticsRun(state: ExoticsRunState) {
  const result = await writeSave(async tx => {
    const current = await currentRun(tx);
    if (!current || current.runId !== state.runId || current.revision !== state.revision) {
      return { applied: false, state: current };
    }
    return { applied: true, state: await putRun(tx, state) };
  });
  cacheRun(result.state);
  return result;
}

export async function recordExoticWord(expected: ExoticsRunState, input: string, solutionsTotal: number) {
  const word = normalizeWord(input);
  const result = await writeSave(async tx => {
    const current = await currentRun(tx);
    if (!current || current.runId !== expected.runId || current.boardNumber !== expected.boardNumber
      || current.puzzle.center !== expected.puzzle.center || current.puzzle.outer.join() !== expected.puzzle.outer.join()
      || current.extraLetters.join() !== expected.extraLetters.join()) {
      return { outcome: 'board-changed' as const, state: current };
    }
    if (word.length < 3 || !validOnExoticBoard(current, word)) throw new Error('Invalid exotic word');
    const { outcome, promotion } = await recordDiscovery(tx, word, current.foundWordsAll);
    if (outcome === 'duplicate-in-game') return { outcome, state: current };
    const reward = scoreExoticWord(current, word, solutionsTotal);
    return { outcome, promotion, state: await putRun(tx, reward.state), reward };
  });
  cacheRun(result.state);
  return result;
}

export async function finishExoticsRun(runId: string) {
  await writeSave(async tx => {
    const current = await currentRun(tx);
    if (current?.runId === runId) await tx.objectStore('kv').delete('exoticsRunState');
  });
  await preloadExoticsRun();
}

/**
 * Verificar si hay una run activa
 */
export function hasActiveRun(): boolean {
  return loadExoticsRun() !== null;
}

/**
 * Crear una nueva run de exóticos
 */
export async function createNewRun(puzzle: ExoticsRunState['puzzle']): Promise<ExoticsRunState> {
  const newRun: ExoticsRunState = {
    lexicon: isCatalan ? 'ca1' : 'es1',
    runId: generateRunId(),
    startedAt: new Date().toISOString(),
    puzzle,
    extraLetters: [],
    solutionsTotal: 0, // Se calculará cuando se añada la primera letra extra
    foundWords: [], // Deprecated - mantener por compatibilidad
    foundWordsAll: [],
    scorePoints: 0,
    xpEarned: 0,
    streak10Count: 0,
    milestones: {
      reached50Percent: false,
      reached100Found: false,
      claimed50PercentBonus: false,
    },
    doublePointsRemaining: 0,
    statsUnlocked: {
      byStartLetter: false,
      lengthHint: false,
    },
    uiState: {
      lengthHintExpanded: false,
      byStartLetterExpanded: true,
      runPanelMinimized: false,
    },
  };
  
  const state = await writeSave(async tx => (await currentRun(tx)) ?? putRun(tx, newRun));
  cacheRun(state);
  return state;
}

/**
 * Generar ID único para la run
 */
function generateRunId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 9);
  return `exotic-${timestamp}-${random}`;
}

/**
 * Actualizar las letras extra de la run activa
 */
export function updateExtraLetters(extraLetters: string[]): void {
  const run = loadExoticsRun();
  if (!run) {
    console.warn('[ExoticsStorage] No hay run activa para actualizar');
    return;
  }
  
  run.extraLetters = extraLetters;
  saveExoticsRun(run);
}

/**
 * Actualizar palabras encontradas
 */
export function updateFoundWords(foundWords: string[]): void {
  const run = loadExoticsRun();
  if (!run) {
    console.warn('[ExoticsStorage] No hay run activa para actualizar');
    return;
  }
  
  run.foundWords = foundWords;
  saveExoticsRun(run);
}

/**
 * Actualizar puntuación
 */
export function updateScore(scorePoints: number): void {
  const run = loadExoticsRun();
  if (!run) {
    console.warn('[ExoticsStorage] No hay run activa para actualizar');
    return;
  }
  
  run.scorePoints = scorePoints;
  saveExoticsRun(run);
}

/**
 * Actualizar milestone
 */
export function updateMilestone(milestone: keyof ExoticsRunState['milestones'], reached: boolean): void {
  const run = loadExoticsRun();
  if (!run) {
    console.warn('[ExoticsStorage] No hay run activa para actualizar');
    return;
  }
  
  run.milestones[milestone] = reached;
  saveExoticsRun(run);
}

/**
 * Actualizar estadísticas desbloqueadas
 */
export function updateStatsUnlocked(stat: keyof ExoticsRunState['statsUnlocked'], unlocked: boolean): void {
  const run = loadExoticsRun();
  if (!run) {
    console.warn('[ExoticsStorage] No hay run activa para actualizar');
    return;
  }
  
  run.statsUnlocked[stat] = unlocked;
  saveExoticsRun(run);
}
