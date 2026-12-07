import type { EventPuzzleTheme } from '../../lib/specialPuzzles';

type GameMarkKind = 'corner' | 'points' | 'nib' | 'pages' | Exclude<EventPuzzleTheme, 'default'>;

export default function GameMark({ kind }: { kind: GameMarkKind }) {
  return (
    <svg className={`game-mark mark-${kind}`} width="24" height="24" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" focusable="false">
      {kind === 'corner' && <>
        <path d="M2 19V2h17M5 13V5h8" />
        <path d="M7 7c5 0 7 2 7 7-5 0-7-2-7-7Z" fill="currentColor" stroke="none" />
        <circle cx="17.5" cy="17.5" r="1" fill="currentColor" stroke="none" />
      </>}
      {kind === 'points' && <>
        <circle cx="12" cy="12" r="9" fill="#e1c18a" />
        <circle cx="12" cy="12" r="6.8" />
        <path d="m12 7 1.7 3.3L17 12l-3.3 1.7L12 17l-1.7-3.3L7 12l3.3-1.7Z" fill="currentColor" stroke="none" />
      </>}
      {kind === 'nib' && <>
        <path d="m4 20 3-10 8-7 6 6-7 8Z" fill="currentColor" fillOpacity=".08" />
        <path d="m5 19 6-6m2-8 6 6" />
        <circle cx="12" cy="12" r="1.3" />
      </>}
      {kind === 'pages' && <>
        <path d="M3 5q5-2 9 1 4-3 9-1v13q-5-2-9 1-4-3-9-1Z" />
        <path d="M12 6v13M6 9q2-.3 3 .6m6 0q1.5-.9 3-.8" />
      </>}
      {kind === 'summer' && <>
        <circle cx="12" cy="12" r="4.3" fill="currentColor" fillOpacity=".15" />
        <path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" />
      </>}
      {kind === 'mothers-day' && <>
        <path d="M4 21q9-5 14-18M8 18c-4-1-5-4-4-7 4 1 5 3 4 7Zm4-5c0-5 0-7 2-9 2 3 2 6-2 9Zm0 1q5-6 10-5-2 6-10 5Z" />
      </>}
      {kind === 'christmas' && <g>
        {[0, 60, 120].map(angle => <path key={angle} transform={`rotate(${angle} 12 12)`} d="M12 2v20M9 4l3 3 3-3m-6 16 3-3 3 3" />)}
      </g>}
      {kind === 'halloween' && <>
        <path d="M9 4q.6 6 6 8-5.3 1-6 8-.8-6.8-6-8 5-1.6 6-8Z" fill="currentColor" fillOpacity=".18" />
        <path d="m18 2 .8 3.2L22 6l-3.2.8L18 10l-.8-3.2L14 6l3.2-.8Z" fill="currentColor" stroke="none" />
      </>}
    </svg>
  );
}
