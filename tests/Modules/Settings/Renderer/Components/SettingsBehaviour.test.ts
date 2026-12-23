import { describe, expect, it } from 'vitest'
import SettingsBehaviour from '../../../../../src/Modules/Settings/Renderer/Components/SettingsBehaviour.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { settingsStoreOver } from './settingsStoreOver'

const boxes = (root: HTMLElement): HTMLInputElement[] => [
  ...root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
]

const toggle = (box: HTMLInputElement | undefined): void => {
  if (!box) throw new Error('no such switch')
  box.click()
}

describe('SettingsBehaviour', () => {
  it('shows each switch as the settings hold it', () => {
    const { store } = settingsStoreOver({
      showRowTags: false,
      shutterSound: true,
      restoreSession: true,
      autoCloseOldest: false
    })
    const mounted = mountComponent(SettingsBehaviour, { store })
    expect(boxes(mounted.root).map((box) => box.checked)).toEqual([
      store.showRowTags,
      store.nestMultiTag,
      true,
      store.maximizeDialogs,
      true,
      false
    ])
    expect(mounted.find('h4').textContent).toBe('Behaviour')
  })

  it('names the window switch in its label, and says what off does in a note under it', () => {
    const mounted = mountComponent(SettingsBehaviour, { store: settingsStoreOver().store })
    const last = mounted
      .findAll('.setting-toggle')
      .find((row) => row.textContent.trim() === 'Maximise tool and snippet windows')
    expect(last?.textContent.trim()).toBe('Maximise tool and snippet windows')
    expect(last?.nextElementSibling?.className).toBe('setting-note')
    expect(last?.nextElementSibling?.textContent.trim()).toBe(
      'Off: each window opens at the size you left it.'
    )
  })

  it('keeps every switch the reader flips', async () => {
    const { store, written } = settingsStoreOver({
      showRowTags: true,
      nestMultiTag: false,
      shutterSound: false,
      maximizeDialogs: false,
      restoreSession: true,
      autoCloseOldest: false
    })
    const mounted = mountComponent(SettingsBehaviour, { store })
    for (const box of boxes(mounted.root)) toggle(box)
    await mounted.settle()
    expect([
      store.showRowTags,
      store.nestMultiTag,
      store.shutterSound,
      store.maximizeDialogs
    ]).toEqual([false, true, true, true])
    expect(written()).toMatchObject({ showRowTags: false, nestMultiTag: true })
    expect(mounted.emissions('keepSession')).toEqual([[false]])
    expect(store.autoCloseOldest).toBe(true)
  })
})
