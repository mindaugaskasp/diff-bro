const QUICKLOOK_SHORTCUT = 'Control+Alt+Space'

// Not ⌘⇧Z / Ctrl+Shift+Z: the binding is global, and that is Redo in every app.
const BY_PLATFORM: Readonly<Record<string, string>> = { darwin: 'Alt+Space' }

// The binding of the quick look-up where none was chosen. Both processes
// ask here: the window stores and shows it, main registers it.
export function defaultQuickLookShortcut(platform: string): string {
  return BY_PLATFORM[platform] ?? QUICKLOOK_SHORTCUT
}
