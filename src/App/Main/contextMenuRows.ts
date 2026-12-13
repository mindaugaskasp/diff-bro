import type { MenuItemConstructorOptions } from 'electron'

interface Pointed {
  readonly editFlags: Readonly<Record<'canCut' | 'canCopy' | 'canPaste', boolean>>
  readonly isEditable: boolean
  readonly selectionText?: string | undefined
}

function editRows({ editFlags, isEditable, selectionText }: Pointed): MenuItemConstructorOptions[] {
  if (isEditable) {
    return [
      { role: 'cut', enabled: editFlags.canCut },
      { role: 'copy', enabled: editFlags.canCopy },
      { role: 'paste', enabled: editFlags.canPaste }
    ]
  }
  return (selectionText ?? '').trim() === '' ? [] : [{ role: 'copy', enabled: editFlags.canCopy }]
}

// The right-click menu, by roles, so the clipboard works whatever the app menu
// holds; none where nothing is selected or editable.
export function contextMenuRows(pointed: Pointed): MenuItemConstructorOptions[] {
  const rows = editRows(pointed)
  return rows.length === 0 ? [] : [...rows, { type: 'separator' }, { role: 'selectAll' }]
}
