import { gunzipSync } from 'fflate';
import { indexSpanishWords, loadDictionary, type DictionaryData } from './dictionary';

export type SpanishVersion = 'legacy' | 'es1';
export const SPANISH_PACKAGE = 'es/lexico-1/';

async function readPackedText(file: string) {
  const response = await fetch(import.meta.env.BASE_URL + SPANISH_PACKAGE + file);
  if (!response.ok) throw new Error('No se pudo descargar el archivo del léxico.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  // Some hosts transparently serve .gz with Content-Encoding: gzip.
  return new TextDecoder().decode(bytes[0] === 31 && bytes[1] === 139 ? gunzipSync(bytes) : bytes);
}

const dictionaries = new Map<SpanishVersion, Promise<DictionaryData>>();
export function getSpanishDictionary(version: SpanishVersion) {
  let pending = dictionaries.get(version);
  if (!pending) {
    pending = (version === 'legacy' ? loadDictionary() : readPackedText('palabras.txt.gz').then(text => {
      const words = text.trimEnd().split('\n');
      if (words.length !== 698880) throw new Error('El léxico está incompleto.');
      return indexSpanishWords(words);
    })).catch(error => { dictionaries.delete(version); throw error; });
    dictionaries.set(version, pending);
  }
  return pending;
}

interface SpanishSenses { s: string[]; l: string[]; p: string[] }
export type Article = Record<string, Record<string, SpanishSenses>>;
const shards = new Map<number, Promise<Record<string, Article>>>();
export async function getSpanishArticle(key: string) {
  let bucket = 0;
  for (const c of key) bucket = (bucket * 31 + c.charCodeAt(0)) % 64;
  let shard = shards.get(bucket);
  if (!shard) {
    shard = readPackedText(`fichas-${bucket}.json.gz`).then(text => JSON.parse(text) as Record<string, Article>)
      .catch(error => { shards.delete(bucket); throw error; });
    if (shards.size >= 4) shards.delete(shards.keys().next().value!);
    shards.set(bucket, shard);
  }
  const articles = await shard;
  return Object.hasOwn(articles, key) ? articles[key] : null;
}
