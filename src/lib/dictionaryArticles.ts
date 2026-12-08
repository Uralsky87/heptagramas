import { gunzipSync } from 'fflate';

export const SPANISH_PACKAGE = 'es/lexico-1/';

export async function readPackedText(file: string, directory = SPANISH_PACKAGE) {
  const response = await fetch(import.meta.env.BASE_URL + directory + file);
  if (!response.ok) throw new Error('No se pudo descargar el archivo del léxico.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  // Some hosts transparently serve .gz with Content-Encoding: gzip.
  return new TextDecoder().decode(bytes[0] === 31 && bytes[1] === 139 ? gunzipSync(bytes) : bytes);
}

interface DictionarySenses { s: string[]; l: string[]; p: string[] }
export type Article = Record<string, Record<string, DictionarySenses>>;
const shards = new Map<string, Promise<Record<string, Article>>>();
export async function getDictionaryArticle(key: string, language: 'es' | 'ca') {
  let bucket = 0;
  for (const c of key) bucket = (bucket * 31 + c.charCodeAt(0)) % 64;
  const id = language + bucket;
  let shard = shards.get(id);
  if (!shard) {
    shard = readPackedText(`fichas-${bucket}.json.gz`, language === 'ca' ? 'ca/fitxes-1/' : SPANISH_PACKAGE).then(text => JSON.parse(text) as Record<string, Article>)
      .catch(error => { shards.delete(id); throw error; });
    if (shards.size >= 4) shards.delete(shards.keys().next().value!);
    shards.set(id, shard);
  }
  const articles = await shard;
  return Object.hasOwn(articles, key) ? articles[key] : null;
}
