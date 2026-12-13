const QUICKLOOK_SHORTCUT = 'CommandOrControl+Shift+Space'

// Ctrl+Shift+Space is parameter info in most Windows editors: taken by
// the whole system, it fights whatever is being typed into.
const BY_PLATFORM: Readonly<Record<string, string>> = { win32: 'Control+Alt+Space' }

// The binding of the quick look-up where none was chosen. Both processes
// ask here: the window stores and shows it, main registers it.
export function defaultQuickLookShortcut(platform: string): string {
  return BY_PLATFORM[platform] ?? QUICKLOOK_SHORTCUT
}
