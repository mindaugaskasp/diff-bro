import type { RegexSearch } from './RegexSearch'
import { replaceAll } from './replaceAll'

// The subject with every match replaced; empty when the pattern does not compile.
export function replacedOutput(search: RegexSearch, subject: string, replacement: string): string {
  const replaced = replaceAll(search, subject, replacement)
  return 'output' in replaced ? replaced.output : ''
}
