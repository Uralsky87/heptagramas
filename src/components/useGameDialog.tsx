import { useLanguage } from '../contexts/useLanguage';
import { useEffect, useRef, useState } from 'react';
import PaperDialog from './PaperDialog';

interface Confirmation {
  title: string;
  message: string;
  action?: string;
}

export default function useGameDialog() {
  const { t } = useLanguage();
  const [request, setRequest] = useState<Confirmation | null>(null);
  const resolve = useRef<((accepted: boolean) => void) | null>(null);

  useEffect(() => () => {
    resolve.current?.(false);
    resolve.current = null;
  }, []);

  function ask(options: Confirmation) {
    if (resolve.current) return Promise.resolve(false);
    return new Promise<boolean>(done => {
      resolve.current = done;
      setRequest(options);
    });
  }

  function finish(accepted: boolean) {
    resolve.current?.(accepted);
    resolve.current = null;
    setRequest(null);
  }

  function notice(message: string) {
    void ask({ title: t('home.exotic_title'), message });
  }

  const dialog = request && (
    <PaperDialog title={request.title} onDismiss={() => finish(false)}>
      <p className="confirmation-message">{request.message}</p>
      <div className="confirmation-actions">
        {request.action && <button onClick={() => finish(false)}>{t('settings.cancel_btn')}</button>}
        <button className="confirm-action" onClick={() => finish(true)}>{request.action ?? t('common.ok')}</button>
      </div>
    </PaperDialog>
  );
  return { ask, notice, dialog };
}
