import { compileSearch } from './compileSearch'
import { faultMessage } from '../../../../Shared/Kernel/faultMessage'
import { REGEX_LIMITS } from './regexLimits'
import type { RegexSearch } from './RegexSearch'

export type Replaced = { readonly output: string } | { readonly error: string }

// String replacement, so $1 and $<name> work as the pattern's author expects.
export function replaceAll(search: RegexSearch, subject: string, replacement: string): Replaced {
  const text = subject.slice(0, REGEX_LIMITS.maxSubject)
  if (search.pattern === '') return { output: text }
  try {
    return { output: text.replaceAll(compileSearch(search), replacement) }
  } catch (fault) {
    return { error: faultMessage(fault) }
  }
}
