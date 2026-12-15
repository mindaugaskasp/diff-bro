// Shown in the Settings picker, each in its own language. en-XA is the generated
// pseudolocale, not a translation: it is listed so the extraction can be
// exercised by hand and by e2e.
export const LOCALES = [
  { id: 'en', name: 'English' },
  { id: 'en-XA', name: 'Pseudolocale (testing)' }
] as const
