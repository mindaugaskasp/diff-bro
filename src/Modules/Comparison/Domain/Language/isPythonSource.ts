const SIGNS: readonly RegExp[] = [
  /^\s*(async\s+)?def\s+\w+\s*\([^)]*\)\s*(->[^:\n]+)?:/mu,
  /^\s*class\s+\w+\s*(\([^)]*\))?\s*:/mu,
  /\bif\s+__name__\s*==\s*['"]__main__['"]\s*:/u
]
const IMPORTS: readonly RegExp[] = [/^\s*from\s+[\w.]+\s+import\b/mu, /^\s*import\s+\w+/mu]
const STATEMENT = /^\s*(print\s*\(|def\s|class\s|@\w+|\w+\s*=)/mu

// A def, a class with a colon, the main guard, or an import beside a
// statement.
export function isPythonSource(text: string): boolean {
  if (SIGNS.some((sign) => sign.test(text))) return true
  return IMPORTS.some((sign) => sign.test(text)) && STATEMENT.test(text)
}
