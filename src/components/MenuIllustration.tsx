import type { EventPuzzleTheme } from '../lib/specialPuzzles';
import HalloweenArtwork from './HalloweenArtwork';

export function MenuIllustration({ scene }: { scene: 'desk' | 'library' | 'atlas' | 'garden' | 'coast' }) {
  return (
    <svg className="menu-illustration" viewBox="0 0 480 144" aria-hidden="true" focusable="false">
      <use href={`${import.meta.env.BASE_URL}menu-engravings.svg#${scene}`} width="480" height="144" />
    </svg>
  );
}

export function EventIllustration({ theme }: { theme: EventPuzzleTheme }) {
  switch (theme) {
    case 'christmas': return <span className="winter-landscape" aria-hidden="true" />;
    case 'halloween': return <HalloweenArtwork />;
    case 'mothers-day': return <MenuIllustration scene="garden" />;
    case 'summer': return <MenuIllustration scene="coast" />;
    default: return null;
  }
}
