import type { ReactNode } from 'react';
import { useLanguage } from '../contexts/useLanguage';
import BackChevronIcon from './icons/BackChevronIcon';
import HomeModeArtwork from './icons/HomeModeArtwork';

interface MenuHeaderProps {
  title: string;
  mode: 'daily' | 'classic' | 'exotic' | 'events' | 'settings';
  onBack: () => void;
  disabled?: boolean;
  ornament?: ReactNode;
}

export default function MenuHeader({ title, mode, onBack, disabled, ornament }: MenuHeaderProps) {
  const { t } = useLanguage();
  return (
    <header className="top-bar menu-header">
      <button className="top-bar-btn top-bar-btn-left" onClick={onBack} disabled={disabled} aria-label={t('common.back')}>
        <BackChevronIcon />
      </button>
      <h1 className="top-bar-title">{title}</h1>
      {ornament ?? <HomeModeArtwork mode={mode === 'daily' ? 'events' : mode} />}
    </header>
  );
}
