const INDENT = '  '
const OPEN_AND_CLOSE = /^<[^/][^>]*>[^<]*<\/[^>]+>$/

// Whether the lines after this one sit a level deeper.
function isOpening(line: string): boolean {
  if (line.startsWith('</') || line.endsWith('/>')) return false
  if (line.startsWith('<?') || line.startsWith('<!')) return false
  return !OPEN_AND_CLOSE.test(line)
}

// A regex reindent, not a parser: a literal > inside an attribute confuses it.
export function formatXml(content: string): string {
  const lines = content.trim().replaceAll(/>\s*</g, '>\n<').split('\n')
  const indented: string[] = []
  let depth = 0
  for (const line of lines.map((raw) => raw.trim()).filter((trimmed) => trimmed !== '')) {
    if (line.startsWith('</')) depth = Math.max(0, depth - 1)
    indented.push(INDENT.repeat(depth) + line)
    if (isOpening(line)) depth += 1
  }
  return indented.join('\n')
}
