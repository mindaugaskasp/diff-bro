const SIGNS: readonly RegExp[] = [
  /\b(const|let|var)\s+[\w{[]/u,
  /=>/u,
  /\bfunction\s*\*?\s*\w*\s*\(/u,
  /\bconsole\.(log|error|warn|info)\s*\(/u,
  /\brequire\s*\(\s*['"]/u,
  /\bmodule\.exports\b/u,
  /\bexport\s+(default|const|function|class|\{)/u,
  /\bimport\b[^\n]*\bfrom\s+['"]/u
]

export function isJavaScriptSource(text: string): boolean {
  return SIGNS.some((sign) => sign.test(text))
}
