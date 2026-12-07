import { useCallback, useEffect, useRef, useState } from 'react';
import { catalanBoardForDate, catalanBoards, type CatalanBoard } from '../lib/catalanLexicon';
import { readCatalanDays, recordCatalanWord, type CatalanDay } from '../lib/catalanProgress';
import { getLastNDays } from '../lib/dailySession';
import { getLevelProgress } from '../lib/xpSystem';
import type { FeedbackSignal } from '../lib/feedback';
import PageContainer from './layout/PageContainer';
import MenuHeader from './MenuHeader';
import HeptagramMiniature from './HeptagramMiniature';
import HeptagramBoardSvg, { type HeptagramBoardHandle } from './HeptagramBoardSvg';
import InitialLoadingScreen from './InitialLoadingScreen';
import WordInput from './WordInput';
import UnifiedFeedback from './UnifiedFeedback';
import EditionSwitch from './EditionSwitch';
import { useLanguage } from '../contexts/useLanguage';
import '../styles/catalanEdition.css';

const base = import.meta.env.BASE_URL;
const formatDate = (date: string) => new Intl.DateTimeFormat('ca', { day: 'numeric', month: 'long' }).format(new Date(date + 'T12:00:00'));

function currentDateRoute(): string | null {
  const date = history.state?.caDate;
  return history.state?.screen === 'ca-daily' && typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
}

export default function CatalanEdition() {
  const { onEditionReady } = useLanguage();
  const [date, setDate] = useState(currentDateRoute);
  const [days, setDays] = useState<CatalanDay[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const dates = getLastNDays(14);

  useEffect(() => {
    let active = true;
    readCatalanDays().then(records => { if (active) setDays(records); })
      .catch(() => { if (active) setError(true); });
    const back = () => setDate(currentDateRoute());
    window.addEventListener('popstate', back);
    return () => { active = false; window.removeEventListener('popstate', back); };
  }, [attempt]);
  useEffect(() => { window.scrollTo(0, 0); }, [date]);
  useEffect(() => { if (days || error) onEditionReady?.(); }, [days, error, onEditionReady]);

  if (!days) return <InitialLoadingScreen error={error} message={error ? 'No s’ha pogut llegir el progrés.' : 'Obrint el quadern…'}>
    {error && <><button onClick={() => { setError(false); setAttempt(n => n + 1); }}>Torna-ho a provar</button><EditionSwitch /></>}
  </InitialLoadingScreen>;

  function openDay(day: string) {
    history.pushState({ screen: 'ca-daily', caDate: day }, '');
    setDate(day);
  }
  const saved = days.find(day => day.date === date);
  if (date) {
    const board = saved ? catalanBoards.find(b => b.id === saved.boardId) : catalanBoardForDate(date);
    if (!board) return <InitialLoadingScreen error message="No s’ha pogut obrir el tauler desat."><button onClick={() => history.back()}>Torna</button></InitialLoadingScreen>;
    return <CatalanGame key={date} date={date} board={board} saved={saved} onBack={() => history.back()}
      onSave={day => setDays(previous => [...(previous ?? []).filter(d => d.date !== day.date), day])} />;
  }
  const level = getLevelProgress(days.reduce((xp, day) => xp + day.xp, 0));
  const today = dates[0];
  const board = catalanBoardForDate(today);
  return <PageContainer className="home-page ca-edition">
    <div className="home-screen">
      <header className="ca-masthead"><span>Edició catalana</span><h1>Palabrarium</h1></header>
      <div className="level-display"><div className="level-header"><span className="level-text">Nivell {level.currentLevel}</span>
        <span className="level-xp">{level.xpInCurrentLevel} / {level.xpNeededForNext} XP</span></div>
        <div className="level-bar-container"><div className="level-bar-fill" style={{ width: level.progressPercentage + '%' }} /></div>
      </div>
      <div className="home-menu">
        <button className="menu-btn menu-btn-daily" onClick={() => openDay(today)}>
          <img className="reading-room" src={base + 'reading-room.svg'} width="640" height="300" alt="" />
          <span className="daily-invitation-body"><span className="daily-invitation-text">
            <time className="daily-invitation-date" dateTime={today}>{formatDate(today)}</time>
            <span className="daily-invitation-title">El repte d’avui</span>
            <span className="daily-invitation-count">{board.solutionCount} paraules</span>
          </span><HeptagramMiniature center={board.center} outer={board.outer} /></span>
          <span className="daily-invitation-action">Obre el diari →</span>
        </button>
        <details className="ca-notes"><summary>Diaris anteriors</summary>
          {dates.slice(1).map(day => <button className="ca-archive-day" key={day} onClick={() => openDay(day)}>
            <span>{formatDate(day)}</span><small>{days.find(d => d.date === day)?.found.length ?? 0} / {catalanBoardForDate(day).solutionCount}</small></button>)}
        </details>
        <details className="ca-notes"><summary>Quines paraules s’hi admeten?</summary>
          <p>Forma mots d’almenys tres lletres amb la lletra central. Pots repetir lletres. La Ç té fitxa pròpia. Per fer NY, toca la N i la Y. Per fer L·L, toca dues vegades la L.</p>
          <p>Els accents i la dièresi apareixen quan encertes el mot. Les grafies que es formen amb les mateixes tecles compten una sola vegada.</p>
          <p>Hi trobaràs noms comuns, plurals, adjectius i infinitius. En aquesta primera edició en queden fora els noms propis i les formes amb apòstrof o guionet.</p>
          <a href={base + 'ca/LEXIC.txt'}>Lèxic de Softcatalà i crèdits</a>{' · '}<a href={base + 'ca/LGPL-2.1.txt'}>Llicència</a>
        </details>
        <EditionSwitch />
      </div>
    </div>
  </PageContainer>;
}

function CatalanGame({ date, board, saved, onSave, onBack }: {
  date: string; board: CatalanBoard; saved?: CatalanDay; onSave: (day: CatalanDay) => void; onBack: () => void;
}) {
  const [solutions, setSolutions] = useState<Map<string, string[]> | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [typed, setTyped] = useState('');
  const [letters, setLetters] = useState(board.outer);
  const [signal, setSignal] = useState<FeedbackSignal | null>(null);
  const controls = useRef<HeptagramBoardHandle>(null);
  const saving = useRef(false);
  const dismiss = useCallback(() => setSignal(null), []);
  const found = saved?.found ?? [];
  useEffect(() => {
    const worker = new Worker(new URL('../lib/catalanLexicon.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = event => {
      if (event.data instanceof Map) setSolutions(event.data);
      else setFailed(true);
    };
    worker.onerror = () => setFailed(true);
    worker.postMessage({ board, url: new URL(base + 'ca/mots-v1.txt', location.origin).href });
    return () => worker.terminate();
  }, [board, attempt]);

  async function submit(word: string) {
    if (saving.current || !solutions) return;
    const id = performance.now();
    const spellings = solutions.get(word);
    if (!spellings || found.includes(word)) {
      const text = found.includes(word) ? 'Ja l’has trobada.' : word.length < 3 ? 'Calen almenys tres lletres.'
        : !word.includes(board.center) ? 'Hi falta la lletra central.' : 'Aquest mot no és al lèxic.';
      setSignal({ kind: 'incorrect', id, text });
      return;
    }
    saving.current = true;
    try {
      const { day, earned } = await recordCatalanWord(date, board, word);
      onSave(day);
      setTyped('');
      setSignal({ kind: earned ? 'correct' : 'already-found', id, text: earned ? spellings.join(' / ') : 'Ja l’has trobada.',
        reward: earned ? `+${earned} XP` : undefined });
    } catch {
      setSignal({ kind: 'incorrect', id, text: 'No s’ha pogut desar. Torna-ho a provar.' });
    } finally { saving.current = false; }
  }
  if (!solutions) return <InitialLoadingScreen error={failed} message={failed ? 'No s’ha pogut obrir el lèxic català.' : 'Preparant el lèxic català…'}>
    {failed && <button onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>Torna-ho a provar</button>}
    <button onClick={onBack}>Torna al quadern</button>
  </InitialLoadingScreen>;
  return <PageContainer className="play-page play-daily ca-edition"><div className="game-screen">
    <MenuHeader mode="daily" title="Diari en català" onBack={onBack} />
    <header className="header game-header"><p className="puzzle-title">{formatDate(date)} · {solutions.size} paraules</p></header>
    <HeptagramBoardSvg ref={controls} center={board.center} outer={letters} onShuffleOuter={setLetters}
      centerLabel="Lletra central" onLetterClick={letter => { if (!saving.current) { setSignal(null); setTyped(w => w + letter); } }}>
      <UnifiedFeedback signal={signal} onAnimationEnd={dismiss} hint="Inclou sempre la lletra central." />
    </HeptagramBoardSvg>
    <WordInput clickedWord={typed} onSubmit={submit} message="" onDeleteLetter={() => setTyped(w => w.slice(0, -1))}
      onShuffle={() => controls.current?.shuffle()} />
    <section className="ca-notes"><h2>Paraules trobades <small>{found.length} / {solutions.size}</small></h2>
      {found.length ? <ul className="ca-words">{found.map(w => <li key={w}>{solutions.get(w)?.join(' / ') ?? w}</li>)}</ul> : <p>Encara no has trobat cap paraula.</p>}
    </section>
    {date < getLastNDays(1)[0] && <details className="ca-notes"><summary>Consulta les solucions</summary>
      <ul className="ca-words">{Array.from(solutions, ([key, forms]) => <li key={key}>{forms.join(' / ')}</li>)}</ul>
    </details>}
  </div></PageContainer>;
}
