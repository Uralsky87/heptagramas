import type { ReactNode } from 'react';
import '../styles/initialLoadingScreen.css';

interface InitialLoadingScreenProps {
  message: string;
  error?: boolean;
  children?: ReactNode;
}

export default function InitialLoadingScreen({ message, error = false, children }: InitialLoadingScreenProps) {
  return (
    <div className="initial-loading-screen">
      <div className="initial-loading-card">
        <img className="initial-loading-emblem" src={`${import.meta.env.BASE_URL}icon-192.svg`} alt="" width="58" height="58" />
        <h1 className="initial-loading-title">Palabrarium</h1>
        <p className="initial-loading-message" role={error ? 'alert' : 'status'}>{message}</p>
        {!error && <div className="initial-loading-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>}
        {children && <div className="status-actions">{children}</div>}
      </div>
    </div>
  );
}
