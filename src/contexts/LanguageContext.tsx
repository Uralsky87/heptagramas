import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { flushPendingWrites } from '../lib/storageAdapter';
import InitialLoadingScreen from '../components/InitialLoadingScreen';
import CatalanEdition from '../components/CatalanEdition';
import { LanguageContext, type Language } from './languageContextStore';

const ca: Record<string, string> = {
  'common.back': 'Torna', 'common.clear': 'Esborra una lletra', 'common.shuffle': 'Barreja les lletres',
  'common.submit': 'Envia', 'game.input_placeholder': 'Toca les lletres del tauler…',
  'game.formed_word': 'Paraula formada',
};

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, choose] = useState<Language>(() => {
    try { return localStorage.getItem('app-language') === 'ca' ? 'ca' : 'es'; }
    catch { return 'es'; }
  });
  const [destination, setDestination] = useState<Language | null>(null);
  const [es, setSpanish] = useState<Record<string, string> | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const notifyReady = useCallback(() => setReady(true), []);
  const turning = destination === language && (ready || (language === 'es' && !es && failed));
  const finishTurn = useCallback(() => {
    setDestination(null);
    setReady(false);
    requestAnimationFrame(() => content.current?.focus({ preventScroll: true }));
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    if (language !== 'es' || es) return;
    let active = true;
    fetch(`${import.meta.env.BASE_URL}i18n/es.json`).then(async response => {
      if (!response.ok) throw new Error();
      const translations = await response.json();
      if (active) setSpanish(translations);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [language, es]);

  useEffect(() => {
    if (!destination) return;
    let active = true;
    const pause = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 180 : 850;
    let timer: number;
    const readingPause = new Promise<void>(resolve => { timer = window.setTimeout(resolve, pause); });
    Promise.all([flushPendingWrites(), readingPause]).then(() => {
      if (!active) return;
      try { localStorage.setItem('app-language', destination); }
      catch { /* The edition can still change for this visit. */ }
      history.replaceState({ screen: 'home' }, '');
      window.scrollTo(0, 0);
      choose(destination);
    });
    return () => { active = false; window.clearTimeout(timer); };
  }, [destination]);

  // Keep the new edition accessible if a browser interrupts the CSS animation.
  useEffect(() => {
    if (!turning) return;
    const timer = window.setTimeout(finishTurn, 1250);
    return () => window.clearTimeout(timer);
  }, [turning, finishTurn]);

  const translations = language === 'ca' ? ca : es!;
  return <LanguageContext.Provider value={{ language, setLanguage: setDestination,
    onEditionReady: destination === language ? notifyReady : undefined, t: key => translations?.[key] ?? key }}>
    <div ref={content} inert={Boolean(destination)} tabIndex={-1} className="edition-content">
      {language === 'ca' ? <CatalanEdition /> : es ? children :
        <InitialLoadingScreen error={failed} message={failed ? 'No se pudo abrir la biblioteca.' : 'Abriendo la biblioteca…'}>
          {failed && <button onClick={() => location.reload()}>Reintentar</button>}
        </InitialLoadingScreen>}
    </div>
    {destination && <div className="edition-opening" lang={destination} data-turning={turning}>
      <div className="edition-leaf" onAnimationEnd={event => {
        if (turning && event.target === event.currentTarget) finishTurn();
      }}>
        <InitialLoadingScreen message={destination === 'ca' ? 'Obrint l’edició catalana…' : 'Abriendo la edición en castellano…'} />
      </div>
    </div>}
  </LanguageContext.Provider>;
}
