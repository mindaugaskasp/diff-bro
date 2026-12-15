import { describe, expect, it } from 'vitest'
import DesktopSettings from '../../../../../src/Modules/Settings/Renderer/Components/DesktopSettings.vue'
import type { LoginItem } from '../../../../../src/Modules/Settings/Renderer/LoginItem'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { settingsStoreOver } from './settingsStoreOver'

function systemLogin(isOn: boolean): { login: LoginItem; turns: boolean[] } {
  const held = { isOn }
  const turns: boolean[] = []
  return {
    turns,
    login: {
      isOn: async () => Promise.resolve(held.isOn),
      turn: async (isWanted): Promise<void> => {
        turns.push(isWanted)
        held.isOn = isWanted
        return Promise.resolve()
      }
    }
  }
}

const switches = (root: HTMLElement): HTMLInputElement[] => [
  ...root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
]

describe('DesktopSettings', () => {
  it('asks the system whether the app starts at sign-in', async () => {
    const { store } = settingsStoreOver({ closeToTray: true })
    const desktop = mountComponent(DesktopSettings, { store, login: systemLogin(true).login })
    await desktop.settle()
    expect(switches(desktop.root).map((box) => box.checked)).toEqual([true, true])
  })

  it('has the system start the app at sign-in, and shows what it then says', async () => {
    const { store } = settingsStoreOver()
    const system = systemLogin(false)
    const desktop = mountComponent(DesktopSettings, { store, login: system.login })
    await desktop.settle()
    switches(desktop.root)[1]?.click()
    await desktop.settle()
    expect(system.turns).toEqual([true])
    expect(switches(desktop.root)[1]?.checked).toBe(true)
  })

  it('keeps the app in the tray once asked', () => {
    const { store, written } = settingsStoreOver({ closeToTray: false })
    const desktop = mountComponent(DesktopSettings, { store, login: systemLogin(false).login })
    switches(desktop.root)[0]?.click()
    expect(store.closeToTray).toBe(true)
    expect(written()).toMatchObject({ closeToTray: true })
  })
})
