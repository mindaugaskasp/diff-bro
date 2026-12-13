import { describe, expect, it } from 'vitest'
import { installAppMenu } from './glueSubject'

const MAC_KILL_SWITCHES = [
  'NSDisabledDictationMenuItem=true',
  'NSDisabledCharacterPaletteMenuItem=true'
]

describe('DevTools', () => {
  it('are nowhere in a packaged build’s menu, and a page asking for them is ignored', async () => {
    for (const platform of ['darwin', 'win32', 'linux']) {
      const menu = await installAppMenu(true, platform)
      expect(menu.roles).not.toContain('toggleDevTools')
      expect(await menu.askDevTools()).toBe(0)
    }
  })

  it('are in a dev run’s View menu, and a page asking for them gets them', async () => {
    const menu = await installAppMenu(false, 'linux')
    expect(menu.roles).toContain('toggleDevTools')
    expect(await menu.askDevTools()).toBe(1)
  })
})

describe('the macOS dictation and emoji items', () => {
  it('are switched off on macOS, dictation being a network service', async () => {
    expect((await installAppMenu(true, 'darwin')).userDefaults).toEqual(MAC_KILL_SWITCHES)
  })

  it('are left alone elsewhere', async () => {
    for (const platform of ['win32', 'linux']) {
      expect((await installAppMenu(true, platform)).userDefaults).toEqual([])
    }
  })
})
