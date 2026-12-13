import { isValidAccelerator } from '../../../src/Shared/Kernel/isValidAccelerator'
import { describe, expect, it } from 'vitest'
import { defaultQuickLookShortcut } from '../../../src/Shared/Kernel/defaultQuickLookShortcut'
import { storedQuickLookShortcut } from '../../../src/Shared/Kernel/storedQuickLookShortcut'

describe('the binding of the quick look-up where none was chosen', () => {
  it('is one on Windows that does not fight parameter info', () => {
    expect(defaultQuickLookShortcut('win32')).toBe('Control+Alt+Space')
  })

  it('is Cmd or Ctrl with Shift and Space everywhere else', () => {
    expect(['darwin', 'linux', ''].map((platform) => defaultQuickLookShortcut(platform))).toEqual([
      'CommandOrControl+Shift+Space',
      'CommandOrControl+Shift+Space',
      'CommandOrControl+Shift+Space'
    ])
  })
})

describe('the binding the settings file holds', () => {
  it('is itself where it is text, and the fallback where it is blank or none', () => {
    expect(
      ['Alt+K', '  ', '', null, 7].map((stored) => storedQuickLookShortcut(stored, 'Alt+Space'))
    ).toEqual(['Alt+K', 'Alt+Space', 'Alt+Space', 'Alt+Space', 'Alt+Space'])
  })
})

describe('the default binding on every platform', () => {
  it('is one the shortcut check lets main register', () => {
    for (const platform of ['win32', 'darwin', 'linux']) {
      expect(isValidAccelerator(defaultQuickLookShortcut(platform)), platform).toBe(true)
    }
  })
})
