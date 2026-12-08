import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { flushPendingWrites } from '../lib/storageAdapter';
import InitialLoadingScreen from '../components/InitialLoadingScreen';
import { edition as language, isCatalan } from '../lib/edition';
import '../styles/catalanEdition.css';
import { LanguageContext, type Language } from './languageContextStore';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [destination, setDestination] = useState<Language | null>(() => history.state?.openingEdition === language ? language : null);
  const [translations, setTranslations] = useState<Record<string, string> | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const notifyReady = useCallback(() => setReady(true), []);
  const turning = destination === language && (ready || failed);
  const finishTurn = useCallback(() => {
    history.replaceState({ ...history.state, openingEdition: undefined }, '');
    setDestination(null);
    setReady(false);
    requestAnimationFrame(() => content.current?.focus({ preventScroll: true }));
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    let active = true;
    fetch(`${import.meta.env.BASE_URL}i18n/${language}.json`).then(async response => {
      if (!response.ok) throw new Error();
      const translations = await response.json();
      if (active) setTranslations(translations);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!destination || destination === language) return;
    let active = true;
    const pause = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 180 : 850;
    let timer: number;
    const readingPause = new Promise<void>(resolve => { timer = window.setTimeout(resolve, pause); });
    Promise.all([flushPendingWrites(), readingPause]).then(() => {
      if (!active) return;
      try { localStorage.setItem('app-language', destination); }
      catch { /* The edition can still change for this visit. */ }
      history.replaceState({ screen: 'home', openingEdition: destination }, '');
      window.scrollTo(0, 0);
      window.location.reload();
    });
    return () => { active = false; window.clearTimeout(timer); };
  }, [destination]);

  // Keep the new edition accessible if a browser interrupts the CSS animation.
  useEffect(() => {
    if (!turning) return;
    const timer = window.setTimeout(finishTurn, 1250);
    return () => window.clearTimeout(timer);
  }, [turning, finishTurn]);

  const t = useCallback((key: string, ...values: (string | number)[]) => {
    const template = translations?.[key] ?? key;
    return values.length ? template.replace(/\{(\d+)\}/g, (slot, i) => String(values[Number(i)] ?? slot)) : template;
  }, [translations]);

  return <LanguageContext.Provider value={{ language, setLanguage: setDestination,
    onEditionReady: destination === language ? notifyReady : undefined, t }}>
    <div ref={content} inert={Boolean(destination)} tabIndex={-1} className="edition-content">
      {translations ? children :
        <InitialLoadingScreen error={failed} message={failed ? (isCatalan ? 'No s’ha pogut obrir la biblioteca.' : 'No se pudo abrir la biblioteca.') : (isCatalan ? 'Obrint la biblioteca…' : 'Abriendo la biblioteca…')}>
          {failed && <button onClick={() => location.reload()}>{isCatalan ? 'Torna-ho a provar' : 'Reintentar'}</button>}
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
