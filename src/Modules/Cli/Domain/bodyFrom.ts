import { BODY_ABORT_WORDS } from './bodyAbortWords'
import { BODY_SAVE_WORDS } from './bodySaveWords'

export interface Body {
  readonly content: string
  readonly isCancelled: boolean
}

// The lines typed at the prompt, up to a save word or the end of input (null).
// A command is matched only as a whole line, so a body may talk about vim.
export function bodyFrom(lines: readonly (string | null)[]): Body {
  const kept: string[] = []
  for (const line of lines) {
    if (line === null || BODY_SAVE_WORDS.includes(line.trim())) break
    if (BODY_ABORT_WORDS.includes(line.trim())) return { content: '', isCancelled: true }
    kept.push(line)
  }
  return { content: kept.join('\n'), isCancelled: false }
}
