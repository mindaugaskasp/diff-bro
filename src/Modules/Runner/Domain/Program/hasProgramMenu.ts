import type { LanguageStatus } from './LanguageStatus'
// There is something to pick, or the language is on and can look again.
export function hasProgramMenu(status: LanguageStatus | null): boolean {
  return (status?.candidates.length ?? 0) > 0 || status?.isEnabled === true
}
