import { useState } from 'react';
import { useLanguage } from '../contexts/useLanguage';
import PaperDialog from './PaperDialog';

export default function EditionSwitch({ disabled = false }: { disabled?: boolean }) {
  const { language, setLanguage } = useLanguage();
  const [confirm, setConfirm] = useState(false);
  const ca = language === 'ca';
  return <>
    <button className="settings-btn settings-btn-primary edition-switch" disabled={disabled} onClick={() => setConfirm(true)}>
      {ca ? 'Obre l’edició en castellà' : 'Abrir la edición en catalán'}
    </button>
    {confirm && <PaperDialog title={ca ? 'Edició en castellà' : 'Edición en catalán'} onDismiss={() => setConfirm(false)}>
      <p>{ca ? 'Hi trobaràs els teus heptagrames, les partides i el nivell de l’edició en castellà.'
        : 'En el cuaderno catalán encontrarás 14 heptagramas de prueba, con sus propias palabras, partidas y nivel.'}</p>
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
