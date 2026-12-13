import type { FormatHint } from '../../../Modules/Comparison/renderer'
import { detectTextFormat, formatJson, formatXml } from '../../../Modules/TextTools/renderer'

interface Side {
  readonly content?: unknown
}

// The text a hint could be about: none once its hint was dismissed.
function offeredText(file: Side | null | undefined, dismissed: unknown): string {
  const content = typeof file?.content === 'string' ? file.content : ''
  return content === dismissed ? '' : content
}

// The offer to format one side: null for text that is not JSON or XML, for
// content whose hint was dismissed, and for text that is pretty already.
// Malformed text carries where and why it does not parse.
export function formatHintOf(file: Side | null | undefined, dismissed: unknown): FormatHint | null {
  const content = offeredText(file, dismissed)
  const found = content === '' ? null : detectTextFormat(content)
  if (!found?.isValid) return found
  const pretty = found.kind === 'json' ? formatJson(content) : formatXml(content)
  return pretty.trim() === content.trim() ? null : { kind: found.kind, isValid: true }
}
