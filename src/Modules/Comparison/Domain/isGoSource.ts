const PACKAGE_LINE = /^package\s+\w+/mu
const FUNC = /\bfunc\s+(\(\s*\w+\s+[\w*.]+\s*\)\s*)?\w+\s*\(/u
const GO_ONLY: readonly RegExp[] = [/:=/u, /\bimport\s+\(/u, /\bfmt\.\w+/u]

// A package line, or a func beside something only Go writes.
export function isGoSource(text: string): boolean {
  if (PACKAGE_LINE.test(text)) return true
  return FUNC.test(text) && GO_ONLY.some((sign) => sign.test(text))
}
