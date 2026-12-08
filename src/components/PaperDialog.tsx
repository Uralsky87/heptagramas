import { useLanguage } from '../contexts/useLanguage';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import '../styles/paperDialog.css';

interface PaperDialogProps {
  title: string;
  onDismiss: () => void;
  children: ReactNode;
  className?: string;
  showClose?: boolean;
}

export default function PaperDialog({ title, onDismiss, children, className = '', showClose = false }: PaperDialogProps) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} className={`paper-dialog ${className}`} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onDismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) onDismiss(); }}>
      <div className="paper-dialog-body">
        <header className="paper-dialog-header">
          <h2 id={titleId}>{title}</h2>
          {showClose && <button className="definition-close" onClick={onDismiss} aria-label={t('dictionary.close')}>×</button>}
        </header>
        {children}
      </div>
    </dialog>
  );
}
