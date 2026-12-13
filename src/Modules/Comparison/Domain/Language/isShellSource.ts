// A block is a script only where it is closed as one.
const BLOCKS: readonly (readonly [RegExp, RegExp])[] = [
  [/^\s*(if|elif)\b[^\n]*;\s*then\b/mu, /^\s*fi\b/mu],
  [/^\s*for\b[^\n]*;\s*do\b/mu, /^\s*done\b/mu],
  [/\becho\s+["'$]/u, /\$\{?\w/u]
]
const LINES: readonly RegExp[] = [/^\s*case\s+.+\s+in\b/mu, /^\s*export\s+\w+=/mu]

export function isShellSource(text: string): boolean {
  const isBlock = BLOCKS.some(([open, close]) => open.test(text) && close.test(text))
  return isBlock || LINES.some((sign) => sign.test(text))
}
