const STRONG: readonly RegExp[] = [/^#{1,6}\s+\S/mu, /\[[^\]]+\]\([^)]+\)/u]
const WEAK: readonly RegExp[] = [/^[-*+]\s+\S/mu, /^\d+\.\s+\S/mu, /^>\s+\S/mu]

// A heading or a link is enough alone. The weaker marks of a list or a
// quote, common in plain prose too, must come at least two together.
export function isMarkdownProse(text: string): boolean {
  const isStrong = STRONG.some((mark) => mark.test(text))
  return isStrong || WEAK.filter((mark) => mark.test(text)).length >= 2
}
