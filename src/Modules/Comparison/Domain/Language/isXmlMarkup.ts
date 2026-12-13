const TAG_PAIR = /<([\w:-]+)(\s[^<>]*)?>[\s\S]*<\/\1\s*>/u
const SELF_CLOSING = /<[\w:-]+[^<>]*\/>/u

// Real markup, and not a lone angle bracket: a tag with its closing pair,
// or one that closes itself.
export function isXmlMarkup(text: string): boolean {
  return text.startsWith('<') && (TAG_PAIR.test(text) || SELF_CLOSING.test(text))
}
