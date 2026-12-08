import { indexWords, loadDictionary, type DictionaryData } from './dictionary';

import { readPackedText } from './dictionaryArticles';

export type SpanishVersion = 'legacy' | 'es1';

const dictionaries = new Map<SpanishVersion, Promise<DictionaryData>>();
export function getSpanishDictionary(version: SpanishVersion) {
  let pending = dictionaries.get(version);
  if (!pending) {
    pending = (version === 'legacy' ? loadDictionary() : readPackedText('palabras.txt.gz').then(text => {
      const words = text.trimEnd().split('\n');
      if (words.length !== 698880) throw new Error('El léxico está incompleto.');
      return indexWords(words);
    })).catch(error => { dictionaries.delete(version); throw error; });
    dictionaries.set(version, pending);
  }
  return pending;
}
