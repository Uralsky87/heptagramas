/**
 * Export/Import de datos en formato JSON
 */

import { openDatabase } from './db';
import { edition, isCatalan } from '../lib/edition';
import type { ExportData } from './types';
import {
  getPlayerState,
  getSettings,
  getExoticsRunState,
  getDailySessions,
  listDailyProgress,
  listClassicProgress,
} from './api';
import { SAVE_VERSION } from './types';
import { flushPendingWrites } from '../lib/storageAdapter';

// ========================================
// Export
// ========================================

/**
 * Exporta todos los datos a un objeto JSON
 */
export async function exportToJson(): Promise<ExportData> {
  await flushPendingWrites();

  const playerState = await getPlayerState();
  const settings = await getSettings();
  const exoticsRunState = await getExoticsRunState();
  const dailyProgress = await listDailyProgress();
  const classicProgress = await listClassicProgress();
  const dailySessions = await getDailySessions();

  // PlayerState por defecto si no existe
  const defaultPlayerState: ExportData['data']['playerState'] = {
    xpTotal: 0,
    level: 1,
    cosmeticsUnlocked: [] as string[],
    settings: {
      soundEnabled: true,
      activeTheme: 'default',
      activeFont: 'classic',
    },
    saveVersion: SAVE_VERSION,
  };

  return {
    schema: 'heptagramas-save',
    edition,
    saveVersion: SAVE_VERSION,
    exportedAt: Date.now(),
    data: {
      playerState: playerState
        ? { ...playerState, saveVersion: SAVE_VERSION }
        : defaultPlayerState,
      settings: settings || undefined,
      exoticsRunState: exoticsRunState || null,
      daily: dailyProgress,
      classic: classicProgress,
      dailySessions: dailySessions || undefined,
    },
  };
}

/**
 * Descarga el export como archivo JSON
 */
export async function downloadExportJson(): Promise<void> {
  try {
    const exportData = await exportToJson();
    const jsonString = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    
    // Generar nombre con timestamp
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const filename = `heptagramas-${edition}-backup-${timestamp}.json`;
    
    // Crear link temporal y disparar descarga
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    console.log('[Export] ✓ Archivo descargado:', filename);
  } catch (error) {
    console.error('[Export] Error al descargar:', error);
    throw error;
  }
}

// ========================================
// Import
// ========================================

/**
 * Valida que el JSON tenga la estructura correcta
 */
function validateImportData(data: unknown): asserts data is ExportData {
  if (!data || typeof data !== 'object') {
    throw new Error(isCatalan ? 'El fitxer no conté cap còpia de seguretat.' : 'Datos inválidos: no es un objeto');
  }

  const record = data as Record<string, unknown>;

  if ((record.edition ?? 'es') !== edition) {
    throw new Error(edition === 'ca' ? 'La còpia pertany a una altra edició.' : 'La copia pertenece a otra edición.');
  }
  if (record.schema !== 'heptagramas-save') {
    throw new Error(isCatalan ? 'Format de còpia desconegut.' : `Schema inválido: esperado "heptagramas-save", recibido "${String(record.schema)}"`);
  }

  if (typeof record.saveVersion !== 'number') {
    throw new Error(isCatalan ? 'Falta la versió de la còpia.' : 'Falta saveVersion o no es un número');
  }

  const nestedData = record.data;

  if (!nestedData || typeof nestedData !== 'object') {
    throw new Error(isCatalan ? 'La còpia és incompleta.' : 'Falta campo "data"');
  }

  const dataRecord = nestedData as Record<string, unknown>;

  if (!dataRecord.playerState || typeof dataRecord.playerState !== 'object') {
    throw new Error(isCatalan ? 'La còpia és incompleta.' : 'Falta campo "data.playerState"');
  }

  const player = dataRecord.playerState as Record<string, unknown>;
  if (!player.settings || typeof player.settings !== 'object' || typeof player.xpTotal !== 'number'
    || (dataRecord.daily !== undefined && !Array.isArray(dataRecord.daily))
    || (dataRecord.classic !== undefined && !Array.isArray(dataRecord.classic))) {
    throw new Error(isCatalan ? 'La còpia és incompleta.' : 'La copia está incompleta.');
  }
}

/**
 * Importa datos desde un archivo JSON
 * @param file Archivo JSON a importar
 * @param mode 'replace' - reemplaza todos los datos existentes
 */
export async function importFromJson(
  file: File,
  mode: 'replace' = 'replace'
): Promise<{ success: boolean; message: string }> {
  try {
    // Leer archivo
    const text = await file.text();
    const data = JSON.parse(text);

    // Validar estructura
    validateImportData(data);

    // Modo replace: borrar todo y cargar nuevo
    if (mode === 'replace') {
      await flushPendingWrites();
      const days = data.data.daily ?? [];
      const classics = data.data.classic ?? [];
      const db = await openDatabase();
      const tx = db.transaction(['kv', 'progress_daily', 'progress_classic'], 'readwrite');
      try {
        const kv = tx.objectStore('kv');
        const daily = tx.objectStore('progress_daily');
        const classic = tx.objectStore('progress_classic');
        await Promise.all([kv.clear(), daily.clear(), classic.clear()]);
        for (const key of ['playerState', 'settings', 'exoticsRunState', 'dailySessions'] as const) {
          const value = data.data[key];
          if (value) await kv.put({ key, value, updatedAt: Date.now() });
        }
        for (const record of days) await daily.put(record);
        for (const record of classics) await classic.put(record);
        await tx.done;
      } catch (error) {
        try { tx.abort(); } catch { /* IndexedDB may already have aborted. */ }
        await tx.done.catch(() => {});
        throw error;
      }
      return { success: true, message: isCatalan
        ? `Dades importades (${days.length} diaris i ${classics.length} partides de clàssics i especials).`
        : `Datos importados correctamente (${days.length} días, ${classics.length} clásicos)` };
    }

    return { success: false, message: 'Modo de importación no soportado' };
  } catch (error) {
    console.error('[Import] Error:', error);
    const message = error instanceof Error ? error.message : 'Error desconocido';
    return { success: false, message: isCatalan ? `Error d’importació: ${message}` : `Error al importar: ${message}` };
  }
}

/**
 * Maneja la selección de archivo desde un input file
 */
export async function handleFileImport(
  event: Event,
  mode: 'replace' = 'replace'
): Promise<{ success: boolean; message: string }> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];

  if (!file) {
    return { success: false, message: 'No se seleccionó ningún archivo' };
  }

  return importFromJson(file, mode);
}
