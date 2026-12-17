export interface ListedShortcut {
  readonly keys: string
  readonly labelKey: string
  readonly label: string
}

export interface ListedShortcutGroup {
  readonly id: string
  readonly labelKey: string
  readonly items: readonly ListedShortcut[]
}

const isMatch = (shortcut: ListedShortcut, needle: string): boolean =>
  shortcut.label.toLowerCase().includes(needle) || shortcut.keys.toLowerCase().includes(needle)

export function matchingShortcutGroups(
  groups: readonly ListedShortcutGroup[],
  query: string
): readonly ListedShortcutGroup[] {
  const needle = query.trim().toLowerCase()
  if (needle === '') return groups
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((shortcut) => isMatch(shortcut, needle))
    }))
    .filter((group) => group.items.length > 0)
}
