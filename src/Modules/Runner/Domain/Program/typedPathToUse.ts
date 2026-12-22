import type { LanguageStatus } from './LanguageStatus'
// A path for main to check, or null when the field holds nothing new.
export function typedPathToUse(draft: string, status: LanguageStatus | null): string | null {
  const path = draft.trim()
  return path === '' || path === status?.path ? null : path
}
