export default function WordToolIcon({ tool }: { tool: 'erase' | 'shuffle' }) {
  return (
    <svg className="word-tool-icon" viewBox="0 0 32 32" width="30" height="30"
      fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true" focusable="false">
      {tool === 'erase' ? (
        <>
          <path d="m11.2 13.8 8.3-8.3a2 2 0 0 1 2.8 0l4.2 4.2a2 2 0 0 1 0 2.8l-8.3 8.3Z"
            fill="currentColor" fillOpacity=".18" />
          <path d="m11.2 13.8-5.3 5.3a2 2 0 0 0 0 2.8l3.7 3.7h3.8l4.8-4.8ZM9.6 25.6h17" />
          <path d="m19.4 9.5 2-2m.4 4.3 2-2" strokeWidth="1.1" />
        </>
      ) : (
        <>
          <rect x="2.5" y="11" width="12" height="15" rx="1.7" fill="currentColor" fillOpacity=".08" />
          <rect x="17.5" y="5" width="12" height="15" rx="1.7" fill="currentColor" fillOpacity=".16" />
          <path d="m5.3 22 3.2-7.4 3.2 7.4m-5.2-2.5h4M20.8 8.8h2.7c3.4 0 3.5 3.6.1 3.6h-2.2m0-3.6v7.4h2.4c3.7 0 3.8-3.8-.3-3.8" strokeWidth="1.35" />
          <path d="M4.8 8C7 5.2 10.1 4.2 14 4.7m-2.3-2.4L14.4 5l-3.1 1.8M27.2 23.6c-2.2 2.8-5.3 3.8-9.2 3.3m2.3 2.4-2.7-2.7 3.1-1.8" />
        </>
      )}
    </svg>
  );
}
