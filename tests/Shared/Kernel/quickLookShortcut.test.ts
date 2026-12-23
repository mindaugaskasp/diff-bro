import { isValidAccelerator } from '../../../src/Shared/Kernel/isValidAccelerator'
import { describe, expect, it } from 'vitest'
import { acceleratorLabel } from '../../../src/Shared/Kernel/acceleratorLabel'
import { defaultQuickLookShortcut } from '../../../src/Shared/Kernel/defaultQuickLookShortcut'
import { storedQuickLookShortcut } from '../../../src/Shared/Kernel/storedQuickLookShortcut'

describe('the binding of the quick look-up where none was chosen', () => {
  it('is Option and Space on macOS, the launcher convention', () => {
    expect(defaultQuickLookShortcut('darwin')).toBe('Alt+Space')
  })

  it('is Ctrl with Alt and Space everywhere else', () => {
    expect(['win32', 'linux', ''].map((platform) => defaultQuickLookShortcut(platform))).toEqual([
      'Control+Alt+Space',
      'Control+Alt+Space',
      'Control+Alt+Space'
    ])
  })

  it('reads in words on each platform', () => {
    expect([
      acceleratorLabel(defaultQuickLookShortcut('darwin'), true),
      acceleratorLabel(defaultQuickLookShortcut('win32'), false),
      acceleratorLabel(defaultQuickLookShortcut('linux'), false)
    ]).toEqual(['Alt+Space', 'Ctrl+Alt+Space', 'Ctrl+Alt+Space'])
  })
})

describe('the binding the settings file holds', () => {
  it('is itself where it is text, and the fallback where it is blank or none', () => {
    expect(
      ['Alt+K', '  ', '', null, 7].map((stored) => storedQuickLookShortcut(stored, 'Alt+Space'))
    ).toEqual(['Alt+K', 'Alt+Space', 'Alt+Space', 'Alt+Space', 'Alt+Space'])
  })

  it('keeps the old default a person already holds', () => {
    expect(storedQuickLookShortcut('CommandOrControl+Shift+Space', 'Alt+Space')).toBe(
      'CommandOrControl+Shift+Space'
    )
  })
})

describe('the default binding on every platform', () => {
  it('is one the shortcut check lets main register', () => {
    for (const platform of ['win32', 'darwin', 'linux']) {
      expect(isValidAccelerator(defaultQuickLookShortcut(platform)), platform).toBe(true)
    }
  })
})
