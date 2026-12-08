import type { ReactNode } from 'react';
import { useLanguage } from '../contexts/useLanguage';
import GameMark from './icons/GameMark';
import BackChevronIcon from './icons/BackChevronIcon';
import HomeModeArtwork from './icons/HomeModeArtwork';

interface MenuHeaderProps {
  title: string;
  mode: 'daily' | 'classic' | 'exotic' | 'events' | 'settings' | 'study';
  onBack: () => void;
  disabled?: boolean;
  backLabel?: string;
  ornament?: ReactNode;
}

export default function MenuHeader({ title, mode, onBack, disabled, backLabel, ornament }: MenuHeaderProps) {
  const { t } = useLanguage();
  return (
    <header className="top-bar menu-header">
      <button className="top-bar-btn top-bar-btn-left" onClick={onBack} disabled={disabled} aria-label={backLabel ?? t('common.back')} title={backLabel}>
        <BackChevronIcon />
      </button>
      <h1 className="top-bar-title">{title}</h1>
      {ornament ?? (mode === 'study' ? <GameMark kind="pages" /> : <HomeModeArtwork mode={mode === 'daily' ? 'events' : mode} />)}
    </header>
  );
}
