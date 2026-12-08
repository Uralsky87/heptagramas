import { edition } from './edition';

export interface BoardView {
  shuffle?: { board: string; letters: string[] } | null;
  shuffleSeed?: number;
  answers?: boolean;
}

export interface StudyReturn extends BoardView {
  gameKey: string;
  scroll: number;
  statsOpen: boolean;
  listScroll: number;
  token: string;
}

export interface GameRoute {
  screen: 'classic-game' | 'daily-game' | 'exotic-play' | 'event-game' | 'special-game';
  edition: typeof edition;
  classicPuzzleId?: string;
  dailyDateKey?: string;
  eventId?: string;
  eventProgressId?: string;
  studyReturn: StudyReturn;
  studyOpen: boolean;
}

const bookmarkKey = 'palabrarium-study-visit-' + edition;

function isGameRoute(route: GameRoute | null): route is GameRoute {
  return route?.edition === edition && ['daily-game','classic-game','event-game','special-game','exotic-play'].includes(route.screen)
    && typeof route.studyReturn?.gameKey === 'string' && typeof route.studyReturn.token === 'string';
}

export function gameView(gameKey: string) {
  const route = history.state;
  return isGameRoute(route) && route.studyReturn.gameKey === gameKey ? route.studyReturn : undefined;
}

// history.state belongs to this tab. The edition bookmark is only used on a fresh launch.
export function readStudyBookmark(): GameRoute | null {
  try {
    const route = JSON.parse(localStorage.getItem(bookmarkKey) ?? 'null');
    return isGameRoute(route) ? route : null;
  } catch { return null; }
}

export function rememberStudyRoute(route: GameRoute) {
  try { localStorage.setItem(bookmarkKey, JSON.stringify(route)); } catch { /* Tab history still works. */ }
}

export function forgetStudyRoute(token?: string) {
  try {
    if (!token || readStudyBookmark()?.studyReturn.token === token) localStorage.removeItem(bookmarkKey);
  } catch { /* Storage may be unavailable in private mode. */ }
}
