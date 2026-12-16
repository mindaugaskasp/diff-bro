import { describe, expect, it } from 'vitest'
import { pasteAction } from '../../../../../src/Modules/Comparison/Domain/Toolbar/pasteAction'
import type { ToolbarState } from '../../../../../src/Modules/Comparison/Domain/Toolbar/toolbarActions'

const STATE: ToolbarState = {
  isStreamed: false,
  hasUnsavedWork: true,
  canSave: true,
  isReady: true,
  comparableKind: 'text',
  isSavedDiff: false,
  isPaste: false,
  canExportImage: true,
  isSpreadsheet: false
}

describe('pasteAction', () => {
  it('leads to pasted text from a comparison of files', () => {
    expect(pasteAction(STATE)).toEqual({
      id: 'toggle-paste',
      labelKey: 'appToolbar.pasteMode',
      tipKey: 'appToolbar.tips.comparePasted',
      icon: 'clipboard',
      isDisabled: false,
      isActive: false,
      isPinned: true
    })
  })

  it('offers the way back to files while pasting, lit', () => {
    expect(pasteAction({ ...STATE, isPaste: true })).toMatchObject({
      labelKey: 'appToolbar.fileMode',
      tipKey: 'appToolbar.tips.backToFiles',
      icon: 'file',
      isActive: true
    })
  })

  it('has no input mode to switch on a saved diff', () => {
    expect(pasteAction({ ...STATE, isSavedDiff: true })).toBeNull()
  })
})
