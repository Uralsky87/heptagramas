import { scoreExoticWord } from './exoticWord';
import type { ExoticsRunState } from '../types';

// Exercise the same scoring function used inside the IndexedDB transaction.
export function testExoticsScoring() {
  const initial: ExoticsRunState = {
    runId: 'scoring-test', startedAt: '2026-01-01', puzzle: { center: 'a', outer: [...'bcdefg'], allowExtraLetters: true },
    extraLetters: [], solutionsTotal: 0, foundWords: [], foundWordsAll: [], scorePoints: 0, xpEarned: 83,
    streak10Count: 0, doublePointsRemaining: 0,
    milestones: { reached50Percent: false, reached100Found: false, claimed50PercentBonus: false },
    statsUnlocked: { byStartLetter: false, lengthHint: false },
    uiState: { lengthHintExpanded: false, byStartLetterExpanded: true, runPanelMinimized: false },
  };
  function equal(actual: number, expected: number, rule: string) {
    if (actual !== expected) throw new Error(rule + ': expected ' + expected + ', got ' + actual);
  }
  const lengths = [20, 25, 30, 35, 45, 55, 60, 65];
  lengths.forEach((points, i) => equal(scoreExoticWord(initial, 'a'.repeat(i + 3), 500).points, points, 'Length'));
  for (const word of ['abcdefg', 'abcdefga']) {
    const points = word.length === 7 ? 105 : 115;
    equal(scoreExoticWord(initial, word, 500).points, points, 'SuperHepta');
    equal(scoreExoticWord({ ...initial, doublePointsRemaining: 1 }, word, 500).points, points * 2, 'Double SuperHepta');
  }

  const bonuses = [150, 225, 340, 510, 765, 1147, 1720, 2580, 3870, 5805];
  let run = initial;
  let total = 0;
  for (let count = 1; count <= 150; count++) {
    // Distinct three-letter test words on the same board, then four-letter words.
    const word = 'a' + (count - 1).toString(7).padStart(2, '0').replace(/\d/g, digit => 'abcdefg'[Number(digit)]);
    const reward = scoreExoticWord(run, word, 200);
    const milestone = count % 10 === 0 && count <= 100 ? bonuses[count / 10 - 1] : 0;
    const half = count === 100 ? 250 : 0;
    equal(reward.milestoneBonus, milestone, 'Ten-word milestone and cap');
    equal(reward.bonus50Percent, half, 'One-time half-board reward');
    total += (word.length === 3 ? 20 : 25) + milestone + half;
    run = reward.state;
    equal(run.scorePoints, total, 'Balance');
    equal(run.xpEarned, initial.xpEarned, 'Historical backup value');
  }
  if (!run.milestones.reached100Found || !run.milestones.claimed50PercentBonus) throw new Error('Missing milestone');
}

if (typeof window !== 'undefined') {
  Object.assign(window, { testExoticsScoring });
}
