export default function HomeModeArtwork({ mode }: { mode: 'classic' | 'exotic' | 'events' | 'settings' }) {
  return (
    <svg className="home-mode-art" width="60" height="52" viewBox="0 0 64 54" aria-hidden="true" focusable="false">
      {mode === 'classic' && <>
        <ellipse cx="32" cy="45" rx="26" ry="3" fill="#795636" opacity=".17" />
        <path d="m6 35 33-6 18 5-33 9Z" fill="#465c4b" /><path d="m6 35 18 6v5L6 40Z" fill="#344c3e" />
        <path d="m24 41 33-7v5l-33 7Z" fill="#c6ad83" /><path d="m24 45 34-7v2l-34 7Z" fill="#465c4b" />
        <path d="m10 30 30-7 14 5-30 9Z" fill="#b9825c" /><path d="m10 30 14 5v5l-14-5Z" fill="#905b40" />
        <path d="m24 35 30-7v5l-30 7Z" fill="#e1cba5" /><path d="m23 39 31-7" stroke="#996846" strokeWidth="1.5" />
        <path d="m4 23 19-9q6-1 12 3 5-6 11-7l13 3-4 14-22 8Z" fill="#674934" />
        <path d="m5 21 17-8q7-2 12 3 4-6 13-7l12 3-6 13-21 8Z" fill="#f3e1bc" />
        <path d="m34 16-2 15m-19-9 10-5m-6 7 9-5m13 0 11-5m-13 9 10-4" fill="none" stroke="#ab8b62" strokeWidth="1.2" strokeLinecap="round" />
        <path d="m42 24-2 7-5 3 1-7Z" fill="#ad5a3d" />
      </>}
      {mode === 'exotic' && <>
        <ellipse cx="32" cy="46" rx="23" ry="3" fill="#795636" opacity=".17" />
        <g transform="rotate(13 32 29)">
          <circle cx="32" cy="7" r="4" fill="none" stroke="#8c704a" strokeWidth="2" />
          <circle cx="32" cy="29" r="19.5" fill="#a98554" stroke="#7d6646" strokeWidth="1.4" />
          <circle cx="32" cy="28" r="16.5" fill="#e9d8b3" stroke="#f6e5c4" />
          <circle cx="32" cy="28" r="13.8" fill="#546b5b" />
          <path d="m32 15 0 3m0 20v3m-13-13h3m20 0h3m-22-9 2 2m14 14 2 2m0-18-2 2m-14 14-2 2" stroke="#d7cc9d" strokeWidth="1.2" />
          <path d="m38 16-3 15-9 9 3-15Z" fill="#e0c599" /><path d="m38 16-6 12-3-3Z" fill="#e8ab77" /><path d="m38 16-3 15-3-3Z" fill="#b97553" />
          <circle cx="32" cy="28" r="2" fill="#f5dea9" stroke="#816743" />
        </g>
      </>}
      {mode === 'settings' && <g transform="rotate(-32 32 27)">
        <ellipse cx="22" cy="24" rx="10" ry="12" fill="#c6a575" stroke="#766546" strokeWidth="2"/>
        <ellipse cx="22" cy="24" rx="6" ry="8" fill="#edddbd" stroke="#9a845e"/>
        <path d="M31 22h23v10h-4v-5h-5v4h-4v-5H31Z" fill="#bd9860" stroke="#766546" strokeWidth="1.5" />
        <path d="M33 24h18" stroke="#efd6a4" />
      </g>}
      {mode === 'events' && <>
        <ellipse cx="32" cy="45" rx="25" ry="3" fill="#795636" opacity=".17" />
        <path d="M11 15 47 9l8 32-37 6Z" fill="#a78962" /><path d="m8 13 37-6 7 33-37 6Z" fill="#f6e4bd" stroke="#9e825e" />
        <path d="m8 13 37-6 2 8-37 6Z" fill="#a55e45" /><path d="m16 9 1 6m17-10 1 6" stroke="#685943" strokeWidth="2.4" strokeLinecap="round" />
        <path d="m16 25 15-2m-14 7 10-2m-8 7 6-1" stroke="#b09a77" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M29 43q12-9 22-24" fill="none" stroke="#627257" strokeWidth="1.5" />
        <path d="M37 37q-8-4-7-10 8 2 7 10Zm3-4q0-9 4-14 3 7-4 14Zm2-1q8-1 12-7-8-1-12 7Zm-8 8q9 2 15-4-7-2-15 4Z" fill="#75836a" />
        <g fill="#a66248"><circle cx="49" cy="21" r="2.5"/><circle cx="53" cy="18" r="2"/><circle cx="49" cy="16" r="2.2"/></g>
      </>}
    </svg>
  );
}
