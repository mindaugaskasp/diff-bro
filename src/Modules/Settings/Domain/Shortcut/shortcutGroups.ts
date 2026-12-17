export interface ShortcutGroup {
  readonly id: string
  readonly labelKey: string
  readonly items: readonly { readonly keys: string; readonly labelKey: string }[]
}

// Written with a stand-in for the modifier of the platform.
const GROUPS: readonly ShortcutGroup[] = [
  {
    id: 'file',
    labelKey: 'shortcuts.group.file',
    items: [
      { keys: 'Mod+1', labelKey: 'shortcuts.openLeft' },
      { keys: 'Mod+2', labelKey: 'shortcuts.openRight' },
      { keys: 'Mod+O', labelKey: 'shortcuts.openAsSnippet' },
      { keys: 'Mod+S', labelKey: 'shortcuts.saveDiff' },
      { keys: 'Mod+Alt+S', labelKey: 'shortcuts.saveSnippetAsFile' },
      { keys: 'Mod+E', labelKey: 'shortcuts.shareDiff' },
      { keys: 'Mod+I', labelKey: 'shortcuts.importShared' },
      { keys: 'Mod+,', labelKey: 'shortcuts.settings' }
    ]
  },
  {
    id: 'comparisons',
    labelKey: 'shortcuts.group.comparisons',
    items: [
      { keys: 'Mod+Shift+T', labelKey: 'shortcuts.newComparison' },
      { keys: 'Mod+Shift+W', labelKey: 'shortcuts.closeComparison' },
      { keys: 'Ctrl+Tab', labelKey: 'shortcuts.nextComparison' },
      { keys: 'Ctrl+Shift+Tab', labelKey: 'shortcuts.prevComparison' }
    ]
  },
  {
    id: 'edit',
    labelKey: 'shortcuts.group.edit',
    items: [
      { keys: 'Mod+Shift+S', labelKey: 'shortcuts.swapSides' },
      { keys: 'F7', labelKey: 'shortcuts.nextChange' },
      { keys: 'Shift+F7', labelKey: 'shortcuts.prevChange' },
      { keys: 'Mod+Shift+C', labelKey: 'shortcuts.copyPatch' },
      { keys: 'Mod+Shift+F', labelKey: 'shortcuts.copyFile' },
      { keys: 'Mod+Shift+1', labelKey: 'shortcuts.copyLeft' },
      { keys: 'Mod+Shift+2', labelKey: 'shortcuts.copyRight' },
      { keys: 'Mod+T', labelKey: 'shortcuts.pasteTextMode' },
      { keys: 'Mod+V', labelKey: 'shortcuts.pasteToCompare' }
    ]
  },
  {
    id: 'view',
    labelKey: 'shortcuts.group.view',
    items: [
      { keys: 'Mod+Shift+P', labelKey: 'shortcuts.commandPalette' },
      { keys: 'Mod+\\', labelKey: 'shortcuts.toggleSplit' },
      { keys: 'Mod+B', labelKey: 'shortcuts.toggleSidebar' },
      { keys: 'Mod+Shift+D', labelKey: 'shortcuts.toggleStructure' },
      { keys: 'Mod+Shift+K', labelKey: 'shortcuts.mergeConflicts' },
      { keys: 'Mod+D', labelKey: 'shortcuts.toggleTheme' },
      { keys: 'F5', labelKey: 'shortcuts.presentation' },
      { keys: 'Mod++', labelKey: 'shortcuts.zoomIn' },
      { keys: 'Mod+-', labelKey: 'shortcuts.zoomOut' },
      { keys: 'Mod+0', labelKey: 'shortcuts.resetZoom' }
    ]
  },
  {
    id: 'tools',
    labelKey: 'shortcuts.group.tools',
    items: [
      { keys: 'Mod+Shift+B', labelKey: 'shortcuts.base64' },
      { keys: 'Mod+Shift+J', labelKey: 'shortcuts.json' },
      { keys: 'Mod+Shift+M', labelKey: 'shortcuts.xml' },
      { keys: 'Mod+Shift+U', labelKey: 'shortcuts.uuid' },
      { keys: 'Mod+Shift+R', labelKey: 'shortcuts.lines' },
      { keys: 'Mod+Shift+X', labelKey: 'shortcuts.crypt' }
    ]
  }
]

// Every shortcut the app advertises, written with the modifier of the
// platform. The keys are bound by the menus; this is what they are
// called, as keys of the catalogue.
export function shortcutGroups(mod: string): ShortcutGroup[] {
  return GROUPS.map((group) => ({
    ...group,
    items: group.items.map((shortcut) => ({
      ...shortcut,
      keys: shortcut.keys.replace(/^Mod(?=\+)/, mod)
    }))
  }))
}
