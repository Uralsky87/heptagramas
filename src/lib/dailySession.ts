/**
 * Sistema de Sesiones Diarias para puzzles del día
 * Cada día tiene su propio progreso independiente, incluso si repite el mismo puzzle
 */

import { edition, isCatalan } from './edition';
import type { Puzzle } from '../types';
import { openDatabase, setDailySessions } from '../storage';
import { SPANISH_CALENDAR_START, findSavedDailyPuzzle, getDailyKey, getDailyPuzzleForDate, getLegacyDailyPuzzleForDate } from './dailyPuzzle';
export { getDailyKey, getDailyPuzzleForDate } from './dailyPuzzle';

export interface DailySession {
  dateKey: string; // "YYYY-MM-DD"
  puzzleId: string; // ID del puzzle usado ese día
  progressId: string; // ID único para el progreso: "daily-<lang>-YYYY-MM-DD"
}

// Cache en memoria para acceso síncrono
let sessionsCache: Record<string, DailySession> | null = null;

/**
 * Precarga las sesiones diarias desde IndexedDB
 */
export async function preloadDailySessions(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(['kv', 'progress_daily'], 'readonly');
  const progress = tx.objectStore('progress_daily');
  const [entry, keys] = await Promise.all([
    tx.objectStore('kv').get('dailySessions'),
    progress.getAllKeys(),
  ]);
  const sessions = (entry?.value ?? {}) as Record<string, DailySession>;

  // Old exports could contain dated progress without the optional session map.
  // Read only unpinned records affected by the new calendar, preferring the language-specific key.
  const missing = keys.filter(key => {
    if (typeof key !== 'string') return false;
    const date = key.replace(isCatalan ? /^ca-/ : /^es-/, '');
    return /^\d{4}-\d{2}-\d{2}$/.test(date) && (isCatalan || date >= SPANISH_CALENDAR_START) && !sessions[getSessionKey(edition, date)];
  });
  const records = await Promise.all(missing.map(key => progress.get(key)));
  await tx.done;
  if (records.length) {
    const puzzles = isCatalan ? (await import('./catalanCatalog')).catalanPuzzles
      : (await import('../data/puzzles.json')).default as Puzzle[];
    for (const record of records) {
      if (!record) continue;
      const dateKey = record.date.replace(isCatalan ? /^ca-/ : /^es-/, '');
      const puzzleId = record.puzzleId ?? (isCatalan ? getDailyPuzzleForDate : getLegacyDailyPuzzleForDate)(dateKey, puzzles).id;
      sessions[getSessionKey(edition, dateKey)] = {
        dateKey, puzzleId, progressId: record.progressId ?? `daily-${record.date}`,
      };
    }
  }
  sessionsCache = sessions;
}

function getSessionKey(language: 'es' | 'ca', dateKey: string): string {
  return `${language}-${dateKey}`;
}

/**
 * Obtiene o crea la sesión diaria para una fecha
 */
export function getDailySession(dateKey: string, puzzles: Puzzle[], language: 'es' | 'ca' = edition): DailySession {
  const sessions = loadAllDailySessions();
  const sessionKey = getSessionKey(language, dateKey);
  
  // Si ya existe sesión para este día, retornarla
  if (sessions[sessionKey]) {
    const existingSession = sessions[sessionKey];
    const storedPuzzle = findSavedDailyPuzzle(existingSession.puzzleId, puzzles);
    const fallbackPuzzle = storedPuzzle || getDailyPuzzleForDate(dateKey, puzzles);
    const normalizedSession: DailySession = {
      dateKey,
      puzzleId: fallbackPuzzle.id,
      progressId: existingSession.progressId || `daily-${language}-${dateKey}`,
    };

    if (
      existingSession.dateKey !== normalizedSession.dateKey ||
      existingSession.puzzleId !== normalizedSession.puzzleId ||
      existingSession.progressId !== normalizedSession.progressId
    ) {
      sessions[sessionKey] = normalizedSession;
      saveDailySessions(sessions);
    }

    return normalizedSession;
  }
  
  // Crear nueva sesión
  const puzzle = getDailyPuzzleForDate(dateKey, puzzles);
  const newSession: DailySession = {
    dateKey,
    puzzleId: puzzle.id,
    progressId: `daily-${language}-${dateKey}`,
  };
  
  // Guardar
  sessions[sessionKey] = newSession;
  saveDailySessions(sessions);
  
  return newSession;
}

/**
 * Resuelve el puzzle real asociado a una sesion diaria.
 * Prioriza el puzzleId guardado para mantener consistencia historica.
 */
export function getPuzzleForDailySession(session: Pick<DailySession, 'dateKey' | 'puzzleId'>, puzzles: Puzzle[]): Puzzle {
  const storedPuzzle = findSavedDailyPuzzle(session.puzzleId, puzzles);
  if (storedPuzzle) {
    return storedPuzzle;
  }

  if (import.meta.env.DEV) {
    console.warn(
      `[DailySession] Puzzle "${session.puzzleId}" no encontrado para ${session.dateKey}. ` +
      'Usando fallback por fecha.'
    );
  }

  return getDailyPuzzleForDate(session.dateKey, puzzles);
}

export function getTodayDailyPuzzle(puzzles: Puzzle[]): Puzzle {
  const date = getDailyKey();
  const session = loadAllDailySessions()[getSessionKey(edition, date)];
  return session ? getPuzzleForDailySession(session, puzzles) : getDailyPuzzleForDate(date, puzzles);
}

/**
 * Carga todas las sesiones diarias (sync - usa cache)
 */
export function loadAllDailySessions(): Record<string, DailySession> {
  if (sessionsCache === null) {
    console.warn('[DailySession] Sesiones no precargadas, retornando objeto vacío');
    return {};
  }
  return sessionsCache;
}

/**
 * Guarda las sesiones diarias (async)
 */
function saveDailySessions(sessions: Record<string, DailySession>): void {
  // Actualizar cache
  sessionsCache = sessions;
  
  // Guardar async (fire and forget)
  setDailySessions(sessions).catch((err) => {
    console.error('Error guardando sesiones diarias:', err);
  });
}

/**
 * Obtiene la lista de los últimos N días (incluyendo hoy)
 */
export function getLastNDays(n: number): string[] {
  const days: string[] = [];
  const today = new Date();
  
  for (let i = 0; i < n; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    days.push(getDailyKey(date));
  }
  
  return days;
}

/**
 * Formatea una fecha en formato legible
 * Ej: "2026-01-04" -> "Sábado 4 de enero"
 */
export function formatDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  
  const today = getDailyKey();
  const yesterday = getDailyKey(new Date(Date.now() - 86400000));
  
  if (dateKey === today) {
    return isCatalan ? 'Avui' : 'Hoy';
  }
  if (dateKey === yesterday) {
    return isCatalan ? 'Ahir' : 'Ayer';
  }
  
  if (isCatalan) return date.toLocaleDateString('ca', { weekday: 'long', month: 'long', day: 'numeric' });
  const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const monthNames = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 
                      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  
  const dayName = dayNames[date.getDay()];
  const monthName = monthNames[date.getMonth()];
  
  return `${dayName} ${day} de ${monthName}`;
}
