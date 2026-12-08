import boards from '../data/puzzles-ca1.json';
import { catalanBoards } from './catalanLexicon';
import type { Puzzle } from '../types';

const pilot: Puzzle[] = catalanBoards.map((board, i) => ({ ...board, mode: 'daily', title: 'Diari ' + (i + 1) }));
export const catalanPuzzles: Puzzle[] = [...pilot, ...boards.map((board): Puzzle => {
  const mode = board.mode === 'daily' ? 'daily' : 'classic';
  const number = Number(board.id.slice(-3));
  return { ...board, mode, title: mode === 'daily' ? 'Diari ' + (pilot.length + number) : 'Heptagrama ' + number };
})];
