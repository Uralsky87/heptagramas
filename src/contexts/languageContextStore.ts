import { createContext } from 'react';

export type Language = 'es' | 'ca';

export interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  onEditionReady?: () => void;
  t: (key: string, ...values: (string | number)[]) => string;
}

export const LanguageContext = createContext<LanguageContextType | undefined>(undefined);
