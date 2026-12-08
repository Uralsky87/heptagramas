import { catalanKey } from './catalanLexicon';
import { indexWords } from './dictionary';

self.onmessage = async ({ data: url }: MessageEvent<string>) => {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error();
    const forms = (await response.text()).trim().split(/\r?\n/);
    if (forms.length !== 287299) throw new Error();
    const spellings = new Map<string, string[]>();
    const keys = new Set<string>();
    for (const form of forms) {
      const key = catalanKey(form);
      keys.add(key);
      if (form !== key) {
        const previous = spellings.get(key);
        if (previous) previous.push(form);
        else spellings.set(key, [form]);
      }
    }
    for (const form of forms) {
      if (spellings.has(form)) spellings.get(form)!.unshift(form);
    }
    self.postMessage({ ...indexWords([...keys]), spellings });
  } catch { self.postMessage(null); }
};
