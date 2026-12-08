/**
 * Tipos de almacenamiento para IndexedDB
 */

import type { PlayerSettings, PlayerState, ExoticsRunState } from '../types';

// Versión del schema de guardado (para migraciones futuras)
export const SAVE_VERSION = 2;

// ========================================
export interface Discovery {
  word: string;
  acceptedCount: number;
}

export interface DiscoveryStats {
  distinctWords: number;
  totalAccepted: number;
}
// ========================================

export interface KVEntry {
  key: string;
  value: unknown;
  updatedAt: number; // timestamp
}

// ========================================
// Object Store: progress_daily
// ========================================

export interface DailyProgress {
  date: string; // "YYYY-MM-DD" - keyPath
  foundWords: string[];
  completed: boolean;
  lastPlayedAt: number; // timestamp
  totalWords?: number;
  puzzleId?: string; // ID del puzzle usado ese día
  progressId?: string; // "daily-YYYY-MM-DD"
}

// ========================================
// Object Store: progress_classic
// ========================================

export interface ClassicProgress {
  id: string; // keyPath - ID del puzzle
  foundWords: string[];
  completed: boolean;
  lastPlayedAt: number; // timestamp
  totalWords?: number;
  score?: number;
  superHeptaWords?: string[];
  startedAt?: number;
  exoticLetter?: string;
}

// ========================================
// Export/Import Schema
// ========================================

export interface ExportData {
  schema: 'heptagramas-save';
  edition?: 'ca' | 'es';
  saveVersion: number;
  exportedAt: number;
  data: {
    playerState: PlayerStateWithVersion;
    settings?: PlayerSettings;
    exoticsRunState: ExoticsRunState | null;
    discoveries?: Discovery[]; // Required since saveVersion 2
    daily: DailyProgress[];
    classic: ClassicProgress[];
    dailySessions?: DailySessionsMap; // Para compatibilidad con sistema actual
  };
}

export interface PlayerStateWithVersion extends PlayerState {
  saveVersion: number;
}

export interface DailySessionEntry {
  dateKey: string;
  puzzleId: string;
  progressId: string;
}

export type DailySessionsMap = Record<string, DailySessionEntry>;
