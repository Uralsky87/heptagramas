import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useLanguage } from '../contexts/useLanguage';
import type { PalabrariumRank } from '../lib/palabrariumRanks';
import { edition } from '../lib/edition';
import { forgetStudyRoute, gameView, rememberStudyRoute, type BoardView, type StudyReturn } from '../lib/studyVisit';
import PaperDialog from './PaperDialog';
import PersonalStudy from './PersonalStudy';
import StudyRoom from './StudyRoom';
import '../styles/rankCelebration.css';

export interface Promotion {
  rank: PalabrariumRank;
  reward?: string;
}

interface Props {
  gameKey: string;
  view: BoardView;
  promotion: Promotion | null;
  dismiss: () => void;
  children: ReactNode;
}

export default function GameStudyVisit({ gameKey, view, promotion, dismiss, children }: Props) {
  const { t, language } = useLanguage();
  const board = useRef<HTMLDivElement>(null);
  const study = useRef<HTMLDivElement>(null);
  const focusBefore = useRef<HTMLElement | null>(null);
  const snapshot = useRef<StudyReturn | undefined>(gameView(gameKey));
  const [visiting, setVisiting] = useState(() => Boolean(gameView(gameKey) && history.state.studyOpen));
  const [unobstructed, setUnobstructed] = useState(false);

  useLayoutEffect(() => {
    const onPop = () => {
      const current = gameView(gameKey);
      if (!current || !history.state.studyOpen) {
        if (snapshot.current) forgetStudyRoute(snapshot.current.token);
      } else {
        snapshot.current = current;
        rememberStudyRoute(history.state);
      }
      setVisiting(Boolean(current && history.state.studyOpen));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [gameKey]);

  useLayoutEffect(() => {
    if (visiting) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      study.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    } else if (snapshot.current) {
      const saved = snapshot.current;
      const stats = board.current?.querySelector<HTMLDetailsElement>('.base-stats');
      if (stats) stats.open = saved.statsOpen;
      const list = board.current?.querySelector('.found-list');
      if (list) list.scrollTop = saved.listScroll;
      const target = focusBefore.current?.isConnected ? focusBefore.current : board.current?.querySelector<HTMLElement>('.word-input');
      target?.focus({ preventScroll: true });
      window.scrollTo({ top: saved.scroll, behavior: 'instant' });
      forgetStudyRoute(saved.token);
    }
  }, [visiting]);

  // A definition or an ability dialog can open while IndexedDB is committing the word.
  useLayoutEffect(() => {
    if (!promotion || !board.current) return;
    const surface = board.current;
    function check() {
      setUnobstructed(!surface.querySelector('dialog[open], .modal-overlay, .puzzle-selector-overlay'));
    }
    check();
    const observer = new MutationObserver(check);
    observer.observe(surface, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
    return () => observer.disconnect();
  }, [promotion]);

  // Capture before the native dialog takes focus. Write only on a new, committed promotion.
  const offered = useRef<Promotion | null>(null);
  useLayoutEffect(() => {
    if (!promotion || !unobstructed || offered.current === promotion) return;
    offered.current = promotion;
    const active = document.activeElement;
    focusBefore.current = active instanceof HTMLElement && board.current?.contains(active) ? active : null;
    snapshot.current = { ...view, gameKey, token: Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'), scroll: window.scrollY,
      statsOpen: Boolean(board.current?.querySelector<HTMLDetailsElement>('.base-stats')?.open),
      listScroll: board.current?.querySelector('.found-list')?.scrollTop ?? 0 };
    const route = { ...history.state, edition, studyReturn: snapshot.current, studyOpen: false };
    history.replaceState(route, '');
    rememberStudyRoute(route);
  }, [promotion, unobstructed, gameKey, view]);

  function continuePlaying() {
    dismiss();
    setUnobstructed(false);
    if (snapshot.current) forgetStudyRoute(snapshot.current.token);
    const target = focusBefore.current ?? board.current?.querySelector<HTMLElement>('.word-input');
    requestAnimationFrame(() => { if (target?.isConnected && !history.state?.studyOpen) target.focus({ preventScroll: true }); });
  }

  function visit() {
    if (history.state?.studyOpen || !snapshot.current) return;
    const route = { ...history.state, studyOpen: true, studyReturn: snapshot.current };
    history.pushState(route, '');
    rememberStudyRoute(route);
    dismiss();
    setUnobstructed(false);
    setVisiting(true);
  }

  return <>
    <div ref={board} hidden={visiting} inert={visiting}>{children}</div>
    {visiting && <div ref={study}><PersonalStudy fromGame onBack={() => history.back()}/></div>}
    {!visiting && promotion && unobstructed && <PaperDialog className="rank-celebration"
      title={t('study.grows')} onDismiss={continuePlaying}>
      <p className="rank-word-count">{t('study.short_many', promotion.rank.threshold.toLocaleString(language))}</p>
      <h3>{t('study.ranks.' + promotion.rank.id)}</h3>
      <StudyRoom rank={promotion.rank.id} label={t('study.room.' + promotion.rank.id)}/>
      <p className="rank-unlock">{t('study.unlock.' + promotion.rank.id)}</p>
      {promotion.reward && <p className="rank-game-reward">{promotion.reward}</p>}
      <div className="confirmation-actions">
        <button onClick={continuePlaying}>{t('study.continue')}</button>
        <button className="confirm-action" onClick={visit}>{t('study.visit')}</button>
      </div>
    </PaperDialog>}
  </>;
}
