// The stored binding, or the fallback where there is none.
export function storedQuickLookShortcut(stored: unknown, fallback: string): string {
  return typeof stored === 'string' && stored.trim() !== '' ? stored : fallback
}
