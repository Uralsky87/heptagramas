// Stable IDs also identify the rank that unlocks a future room decoration.
export const palabrariumRanks = [
  { id: 'apprentice', threshold: 0 },
  { id: 'seeker', threshold: 25 },
  { id: 'collector', threshold: 75 },
  { id: 'weaver', threshold: 150 },
  { id: 'inquirer', threshold: 300 },
  { id: 'artisan', threshold: 500 },
  { id: 'custodian', threshold: 800 },
  { id: 'explorer', threshold: 1200 },
  { id: 'scholar', threshold: 1800 },
  { id: 'master', threshold: 2500 },
  { id: 'sage', threshold: 3500 },
  { id: 'archivist', threshold: 5000 },
] as const;

export type PalabrariumRank = typeof palabrariumRanks[number];

export function getPalabrariumRank(distinctWords: number) {
  const nextIndex = palabrariumRanks.findIndex(rank => rank.threshold > distinctWords);
  const next = nextIndex < 0 ? null : palabrariumRanks[nextIndex];
  const current = nextIndex < 0 ? palabrariumRanks[palabrariumRanks.length - 1]
    : palabrariumRanks[Math.max(0, nextIndex - 1)];
  return { current, next, remaining: next ? next.threshold - distinctWords : 0 };
}
