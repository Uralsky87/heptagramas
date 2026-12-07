import boards from '../data/puzzles-es1.json';
import type { Puzzle } from '../types';

export const spanishClassicBoards = (boards as Puzzle[]).filter(p => p.mode === 'classic');
export const spanishDailyBoards = (boards as Puzzle[]).filter(p => p.mode === 'daily');

/** Keep the slot in its published order and honour either edition's saved game. */
export function chooseClassicBoards<T extends { id: string }>(boards: T[], hasProgress: (board: T) => boolean): T[] {
  const byId = new Map(boards.map(board => [board.id, board]));
  return boards.flatMap(board => {
    if (board.id.startsWith('es1-') && byId.has(board.id.slice(4))) return [];
    const revised = byId.get('es1-' + board.id);
    if (!revised) return [board];
    if (hasProgress(board)) return hasProgress(revised) ? [board, revised] : [board];
    return [revised];
  });
}
