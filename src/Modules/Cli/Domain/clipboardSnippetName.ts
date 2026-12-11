import { minuteStamp } from './minuteStamp'

// The name a clipboard capture is saved under.
export function clipboardSnippetName(moment: Date = new Date()): string {
  return `Clipboard - ${minuteStamp(moment)}`
}
