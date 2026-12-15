// Words that make a block in braces a program and not a rule.
const CODE_WORD =
  /\b(function|const|let|var|interface|class|enum|import|export|return|def|func|fn|public|private|protected)\b|=>/u
const AT_RULE = /@(media|import|font-face|keyframes|supports|charset|namespace)\b/iu
const RULE = /(^|[};])\s*[*.#:@]?[\w-][^\n{}]*\{[^{}]*[\w-]+\s*:\s*[^{}]+;?\s*\}/mu

export function isCssSource(text: string): boolean {
  return !CODE_WORD.test(text) && (AT_RULE.test(text) || RULE.test(text))
}
