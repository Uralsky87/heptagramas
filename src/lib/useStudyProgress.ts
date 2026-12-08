import { useEffect, useState } from 'react';
import { getDiscoveryStats } from '../storage/discoveries';
import type { DiscoveryStats } from '../storage/types';
import { getPalabrariumRank } from './palabrariumRanks';

type ReadState = { status: 'loading' | 'error' } | { status: 'ready'; stats: DiscoveryStats };

export function useStudyProgress() {
  const [state, setState] = useState<ReadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let request = 0;
    async function read() {
      const current = ++request;
      try {
        const stats = await getDiscoveryStats();
        if (!Number.isSafeInteger(stats.distinctWords) || stats.distinctWords < 0
          || !Number.isSafeInteger(stats.totalAccepted) || stats.totalAccepted < stats.distinctWords) {
          throw new Error('Invalid discovery counters');
        }
        if (current === request) setState({ status: 'ready', stats });
      } catch {
        if (current === request) setState({ status: 'error' });
      }
    }
    function onVisible() {
      if (!document.hidden) void read();
    }
    void read();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      request++;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [attempt]);

  function retry() {
    setState({ status: 'loading' });
    setAttempt(value => value + 1);
  }
  const progress = state.status === 'ready'
    ? { ...state.stats, ...getPalabrariumRank(state.stats.distinctWords) }
    : null;
  return { progress, status: state.status, retry };
}
