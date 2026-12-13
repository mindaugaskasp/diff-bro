const SIGNS: readonly RegExp[] = [
  /\bfn\s+\w+\s*(<[^>]*>)?\s*\(/u,
  /\blet\s+mut\s+\w+/u,
  /\b(println!|panic!|vec!|format!)/u,
  /\buse\s+\w+::/u
]

export function isRustSource(text: string): boolean {
  return SIGNS.some((sign) => sign.test(text))
}
