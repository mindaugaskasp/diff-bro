// Nothing stored reads as an empty library, never as an unreadable one.
export function isUnreadableLibrary(stored: string | null): boolean {
  if (stored === null || stored.trim() === '') return false
  try {
    const parsed: unknown = JSON.parse(stored)
    return typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)
  } catch {
    return true
  }
}
