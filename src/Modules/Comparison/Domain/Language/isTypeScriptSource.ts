const SIGNS: readonly RegExp[] = [
  /\binterface\s+\w+\s*(<[^>]*>)?\s*\{/u,
  /\btype\s+\w+\s*=/u,
  /\benum\s+\w+\s*\{/u,
  /\bimport\s+type\b/u,
  // An annotation followed by the punctuation of code, and not prose such
  // as "count: number of files".
  /:\s*(string|number|boolean|any|unknown|never|void)\s*[;,)\]}=|&>]/u,
  /\bas\s+(const|string|number|boolean|\w+(\[\]|<[^>]*>))/u,
  // A name may start with a dollar here, and is annotated: PHP's own form
  // has no colon.
  /\b(readonly|public|private|protected)\s+[\w$]+\s*[:?]/u
]

// TypeScript by the syntax of its types.
export function isTypeScriptSource(text: string): boolean {
  return SIGNS.some((sign) => sign.test(text))
}
