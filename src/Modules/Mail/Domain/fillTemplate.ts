import { headerText } from './headerText'

export interface TemplateParts {
  readonly template: string
  readonly name: string
  readonly expires: string
}

// The subject of a sealed diff's message. The placeholders resolve in main, so
// the same text is produced whoever asks.
export function fillTemplate(parts: TemplateParts): string {
  return headerText(
    parts.template.replaceAll('{name}', parts.name).replaceAll('{expires}', parts.expires)
  )
}
