import { FORMAT_TYPES } from './formatTypes'

const IDS: readonly string[] = FORMAT_TYPES.map((type) => type.id)

// The snippet's own language when it has a formatter, else what the content looks like.
export function suggestedFormatType(language: string | undefined, content: string): string {
  if (language !== undefined && IDS.includes(language)) return language
  return content.trimStart().startsWith('<') ? 'xml' : 'json'
}
