// One document owns one edition's database and in-memory caches for its whole lifetime.
export const edition: 'ca' | 'es' = (() => {
  if (typeof window === 'undefined') return 'es';
  try {
    const opening = window.history.state?.openingEdition;
    if (opening === 'ca' || opening === 'es') return opening;
    return window.localStorage.getItem('app-language') === 'ca' ? 'ca' : 'es';
  } catch { return 'es'; }
})();

export const isCatalan = edition === 'ca';
