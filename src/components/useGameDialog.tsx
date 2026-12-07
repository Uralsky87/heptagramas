import { useEffect, useRef, useState } from 'react';
import PaperDialog from './PaperDialog';

interface Confirmation {
  title: string;
  message: string;
  action?: string;
}

export default function useGameDialog() {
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
    void ask({ title: 'Exóticos', message });
  }

  const dialog = request && (
    <PaperDialog title={request.title} onDismiss={() => finish(false)}>
      <p className="confirmation-message">{request.message}</p>
      <div className="confirmation-actions">
        {request.action && <button onClick={() => finish(false)}>Cancelar</button>}
        <button className="confirm-action" onClick={() => finish(true)}>{request.action ?? 'Entendido'}</button>
      </div>
    </PaperDialog>
  );
  return { ask, notice, dialog };
}
