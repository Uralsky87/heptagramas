import { useState, useEffect } from 'react';
import PaperDialog from './PaperDialog';
import { normalizeString } from '../lib/normalizeChar';
import { getSpanishArticle, type Article, SPANISH_PACKAGE } from '../lib/spanishLexicon';

interface DefinitionModalProps {
  word: string;
  definition?: string;
  isOpen: boolean;
  onClose: () => void;
}

export default function DefinitionModal({ word, definition, isOpen, onClose }: DefinitionModalProps) {
  const [path, setPath] = useState<string[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; article?: Article | null; failed?: boolean }>();
  const current = path.at(-1) ?? word;
  const key = normalizeString(current, true);
  useEffect(() => {
    if (!isOpen || definition) return;
    let active = true;
    getSpanishArticle(key).then(article => {
      if (active) setResult({ key, article });
    }).catch(() => {
      if (active) setResult({ key, failed: true });
    });
    return () => { active = false; };
  }, [key, isOpen, definition, attempt]);
  if (!isOpen) return null;

  const article = result?.key === key ? result.article : undefined;
  const sources = new Set(article ? Object.values(article).flatMap(groups =>
    Object.values(groups).flatMap(group => group.p)) : []);

  return (
    <PaperDialog className="definition-modal" title={current} onDismiss={onClose} showClose>
      {path.length > 0 && <button className="lemma-link" onClick={() => setPath(path.slice(0, -1))}>← Volver a {path.at(-2) ?? word}</button>}
      {definition ? <p className="definition-text">{definition}</p> : article ? <>
        {Object.entries(article).map(([spelling, groups]) => <section key={spelling} className="dictionary-entry">
          <h3>{spelling}</h3>
          {spelling.includes('-') && <p className="dictionary-note">Elemento de formación de palabras. Solo se muestra como referencia.</p>}
          {Object.entries(groups).map(([category, group]) => <div key={category}>
            <h4>{category}</h4>
            {group.s.length > 0 && <ol>{group.s.map(sense => <li key={sense}>{sense}</li>)}</ol>}
            {group.l.length > 0 && <p>Forma de {group.l.map((lemma, i) => <span key={lemma}>
              {i > 0 && ', '}{[word, ...path].some(w => normalizeString(w, true) === normalizeString(lemma, true))
                ? lemma : <button className="lemma-link" onClick={() => setPath([...path, lemma])}>{lemma}</button>}
            </span>)}</p>}
          </div>)}
        </section>)}
        <footer className="dictionary-credit">Adaptado de Wikcionario. {Array.from(sources).map(source =>
          <a key={source} href={'https://es.wiktionary.org/wiki/' + encodeURIComponent(source) + '#Español'} target="_blank" rel="noreferrer">{source}</a>)}
          <a href={import.meta.env.BASE_URL + SPANISH_PACKAGE + 'FUENTES.txt'} target="_blank" rel="noreferrer">Créditos y licencia CC BY-SA 4.0</a>
        </footer>
      </> : result?.key === key && result.failed ? <p role="alert">No se pudo cargar la ficha. <button className="lemma-link" onClick={() => { setResult(undefined); setAttempt(attempt + 1); }}>Reintentar</button></p>
        : <p className="definition-text" role="status">{article === null ? 'Esta palabra no tiene ficha en esta edición del diccionario.' : 'Consultando el diccionario…'}</p>}
    </PaperDialog>
  );
}
