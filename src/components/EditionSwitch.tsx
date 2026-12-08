import { useState } from 'react';
import { useLanguage } from '../contexts/useLanguage';
import PaperDialog from './PaperDialog';

export default function EditionSwitch() {
  const { language, setLanguage, t } = useLanguage();
  const [confirm, setConfirm] = useState(false);
  const ca = language === 'ca';
  return <>
    <div className="edition-flags" role="group" aria-label={t('home.language')}>
      {(['es', 'ca'] as const).map(edition => {
        const current = language === edition;
        const label = t(`home.language_${edition}`);
        return (
          <button key={edition} type="button" className="edition-flag" disabled={current}
            aria-current={current || undefined} aria-haspopup={current ? undefined : 'dialog'}
            aria-label={label} title={label} onClick={() => setConfirm(true)}>
            <svg viewBox="0 0 27 18" width="27" height="18" aria-hidden="true" focusable="false">
              <rect width="27" height="18" fill="#efbf52" />
              <path fill="#ae3935" d={edition === 'es'
                ? 'M0 0h27v4.5H0z M0 13.5h27V18H0z'
                : 'M0 2h27v2H0z M0 6h27v2H0z M0 10h27v2H0z M0 14h27v2H0z'} />
            </svg>
          </button>
        );
      })}
    </div>
    {confirm && <PaperDialog title={ca ? 'Edició en castellà' : 'Edición en catalán'} onDismiss={() => setConfirm(false)}>
      <p>{ca ? 'Hi trobaràs els teus heptagrames, les partides i el nivell de l’edició en castellà.'
        : 'La edición catalana tiene sus propios heptagramas, palabras, partidas y nivel.'}</p>
      <div className="confirmation-actions">
        <button autoFocus onClick={() => setConfirm(false)}>{ca ? 'Queda’t aquí' : 'Quedarme aquí'}</button>
        <button className="confirm-action" onClick={() => {
          setConfirm(false);
          setLanguage(ca ? 'es' : 'ca');
        }}>{ca ? 'Entra en castellà' : 'Entrar en catalán'}</button>
      </div>
    </PaperDialog>}
  </>;
}
