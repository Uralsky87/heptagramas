import { solveCatalan, type CatalanBoard } from './catalanLexicon';

let forms: Promise<string[]> | undefined;
self.onmessage = async ({ data }: MessageEvent<{ board: CatalanBoard; url: string }>) => {
  try {
    forms ??= fetch(data.url).then(async response => {
      if (!response.ok) throw new Error('Lèxic no disponible');
      return (await response.text()).trim().split(/\r?\n/);
    });
    const words = solveCatalan(await forms, data.board);
    if (words.size !== data.board.solutionCount) throw new Error('Versió del lèxic incorrecta');
    self.postMessage(words);
  } catch {
    forms = undefined;
    self.postMessage(null);
  }
};
