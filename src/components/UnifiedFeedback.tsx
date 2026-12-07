import { useEffect } from 'react';
import type { FeedbackBannerKind, FeedbackSignal } from '../lib/feedback';
import '../styles/unifiedFeedback.css';

const duration: Record<FeedbackBannerKind, number> = {
  correct: 1700,
  superhepta: 2200,
  incorrect: 1650,
  'already-found': 1800,
  'missing-central': 2300,
};

export default function UnifiedFeedback({ signal, onAnimationEnd, hint }: {
  signal: FeedbackSignal | null;
  onAnimationEnd: () => void;
  hint?: string;
}) {
  useEffect(() => {
    if (!signal) return;
    const timeout = window.setTimeout(onAnimationEnd, duration[signal.kind]);
    return () => window.clearTimeout(timeout);
  }, [signal, onAnimationEnd]);

  return (
    <div className="board-caption">
      {!signal && (hint ? <span className="board-hint">{hint}</span> : <span className="caption-ornament" aria-hidden="true">✦</span>)}
      <div className="unified-feedback" role="status" aria-atomic="true">
        {signal && (
          <div key={signal.id} className={`unified-feedback-badge is-${signal.kind}`}>
            {signal.kind === 'superhepta' && <span aria-label="SuperHepta">✦</span>}
            <span className="unified-feedback-text">{signal.text}</span>
            {signal.reward && <strong className="feedback-reward">{signal.reward}</strong>}
          </div>
        )}
      </div>
    </div>
  );
}
