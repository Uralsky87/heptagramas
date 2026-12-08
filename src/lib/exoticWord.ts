import type { ExoticsRunState } from '../types';
import { normalizeWord } from './normalizeWord';

export function validOnExoticBoard(run: ExoticsRunState, word: string) {
  const center = normalizeWord(run.puzzle.center);
  const letters = new Set(normalizeWord([center, ...run.puzzle.outer, ...run.extraLetters].join('')));
  return word.includes(center) && [...word].every(letter => letters.has(letter));
}

// Applied to the persisted run under its write lock, including any previous word from another tab.
export function scoreExoticWord(run: ExoticsRunState, word: string, solutionsTotal: number) {
  const foundWordsAll = [...run.foundWordsAll, word].sort();
  const validWordCount = foundWordsAll.filter(w => validOnExoticBoard(run, w)).length;
  const isSH = [run.puzzle.center, ...run.puzzle.outer].every(letter => word.includes(normalizeWord(letter)));
  const basePoints = word.length < 8 ? [20, 25, 30, 35, 45][word.length - 3] : 55 + (word.length - 8) * 5;
  const doubled = run.doublePointsRemaining > 0;
  const wordPoints = (basePoints + (isSH ? 60 : 0)) * (doubled ? 2 : 1);
  const tier = Math.floor(validWordCount / 10);
  const bonuses = [0, 150, 225, 340, 510, 765, 1147, 1720, 2580, 3870, 5805];
  const milestoneBonus = tier > run.streak10Count ? bonuses[tier] ?? 0 : 0;
  const half = solutionsTotal > 0 && validWordCount / solutionsTotal >= 0.5;
  const bonus50Percent = half && !run.milestones.reached50Percent && !run.milestones.claimed50PercentBonus ? 250 : 0;
  const points = wordPoints + milestoneBonus + bonus50Percent;
  const state: ExoticsRunState = {
    ...run, foundWords: foundWordsAll, foundWordsAll, solutionsTotal,
    scorePoints: run.scorePoints + points,
    streak10Count: milestoneBonus ? tier : run.streak10Count,
    doublePointsRemaining: doubled ? run.doublePointsRemaining - 1 : 0,
    milestones: { ...run.milestones, reached100Found: run.milestones.reached100Found || validWordCount >= 100,
      ...(bonus50Percent ? { reached50Percent: true, claimed50PercentBonus: true } : {}) },
  };
  return { state, points, isSH, doubled, milestoneBonus, validWordCount, bonus50Percent };
}
