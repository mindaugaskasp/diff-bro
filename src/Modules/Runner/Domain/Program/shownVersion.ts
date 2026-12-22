import type { LanguageStatus } from './LanguageStatus'
// The version is shown only while the field holds the program in use.
export function shownVersion(draft: string, status: LanguageStatus | null): string | null {
  if (!status?.path) return null
  return draft === status.path ? status.version : null
}
