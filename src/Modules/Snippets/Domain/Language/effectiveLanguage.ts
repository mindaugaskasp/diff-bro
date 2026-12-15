// The language asked for, else what detection found: 'auto' is a request to
// detect, not a language.
export function effectiveLanguage<TDetected>(
  language: string | null | undefined,
  detected: TDetected
): string | TDetected {
  return language === undefined || language === null || language === '' || language === 'auto'
    ? detected
    : language
}
