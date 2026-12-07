import { letterMask, type DictionaryData } from './dictionary';
import { normalizeChar } from './normalizeChar';

/**
 * Resuelve un puzzle: encuentra todas las palabras válidas
 * que contienen la letra central y solo usan las letras permitidas.
 * 
 * Normaliza TODAS las letras usando normalizeChar para consistencia.
 * 
 * @param center - Letra central obligatoria
 * @param outer - Letras exteriores (6 letras)
 * @param dictionary - Diccionario preprocesado
 * @param minLen - Longitud mínima (default: 3)
 * @param allowEnye - Si permite ñ (default: true, ñ nunca puede ser letra central)
 * @param exoticLetter - Letra extra opcional para modo exótico (8 letras total). NO USAR en Diario/Clásicos.
 * @returns Array de palabras válidas (normalizadas)
 */
export function solvePuzzle(
  center: string,
  outer: string[],
  dictionary: DictionaryData,
  minLen: number = 3,
  allowEnye: boolean = true,
  exoticLetter?: string
): string[] {
  // Normalizar letras del puzzle
  const normalizedCenter = normalizeChar(center, allowEnye);
  const normalizedOuter = outer.map(l => normalizeChar(l, allowEnye));
  const normalizedExotic = exoticLetter ? normalizeChar(exoticLetter, allowEnye) : undefined;

  const centerMask = letterMask(normalizedCenter);
  if (!centerMask) return [];
  const extraMask = letterMask(normalizedOuter.join('') + (normalizedExotic ?? '')) & ~centerMask;
  const solutions: string[] = [];
  const distinctOuter = new Set([...normalizedOuter, normalizedExotic].filter(l => l && l !== normalizedCenter));
  // An exotic run can acquire many extra letters. Scan existing masks when cheaper.
  if (2 ** distinctOuter.size > dictionary.byMask.size) {
    const allowed = extraMask | centerMask;
    for (const [mask, group] of dictionary.byMask) {
      if ((mask & centerMask) && !(mask & ~allowed)) {
        for (const word of group) if (word.length >= minLen) solutions.push(word);
      }
    }
    return solutions.sort();
  }
  // Un tablero ordinario tiene solo 64 subconjuntos de letras exteriores.
  let subset = extraMask;
  while (true) {
    const matches = dictionary.byMask.get(subset | centerMask);
    if (matches) {
      for (const word of matches) if (word.length >= minLen) solutions.push(word);
    }
    if (!subset) break;
    subset = (subset - 1) & extraMask;
  }
  return solutions.sort();
}
