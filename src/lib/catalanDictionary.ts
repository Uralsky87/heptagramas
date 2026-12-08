import { readPackedText } from './dictionaryArticles';
import type { DictionaryData } from './dictionary';

type CatalanDictionary = DictionaryData & { spellings: Map<string, string[]> };
let loaded: Promise<CatalanDictionary> | undefined;
let spellings: CatalanDictionary['spellings'] | undefined;

export function getCatalanSpellings(key: string) {
  return spellings?.get(key) ?? [key];
}

export function getCatalanDictionary() {
  loaded ??= new Promise<CatalanDictionary>((resolve, reject) => {
    const worker = new Worker(new URL('./catalanLexicon.worker.ts', import.meta.url), { type: 'module' });
    const fail = () => { worker.terminate(); reject(new Error('No s’ha pogut obrir el lèxic català.')); };
    worker.onerror = fail;
    worker.onmessageerror = fail;
    worker.onmessage = ({ data }: MessageEvent<CatalanDictionary | null>) => {
      if (!data) { fail(); return; }
      worker.terminate();
      spellings = data.spellings;
      resolve(data);
    };
    worker.postMessage(new URL(import.meta.env.BASE_URL + 'ca/mots-v1.txt', location.origin).href);
  }).catch(error => { loaded = undefined; throw error; });
  return loaded;
}

let lemmas: Promise<Record<string, string[]>> | undefined;
export async function getCatalanLemmas(key: string) {
  lemmas ??= readPackedText('lemes-v1.json.gz', 'ca/').then(text => JSON.parse(text) as Record<string, string[]>)
    .catch(error => { lemmas = undefined; throw error; });
  const forms = await lemmas;
  return [...new Set(getCatalanSpellings(key).flatMap(form => Object.hasOwn(forms, form) ? forms[form] : []))];
}
