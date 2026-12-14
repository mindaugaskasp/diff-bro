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
    const { store } = settingsStoreOver({ showRowTags: false, shutterSound: true })
    const mounted = mountComponent(SettingsBehaviour, { store })
    expect(boxes(mounted.root).map((box) => box.checked)).toEqual([
      store.showRowTags,
      store.nestMultiTag,
      true,
      store.maximizeDialogs
    ])
    expect(mounted.find('h4').textContent).toBe('Behaviour')
  })

  it('keeps every switch the reader flips', async () => {
    const { store, written } = settingsStoreOver({
      showRowTags: true,
      nestMultiTag: false,
      shutterSound: false,
      maximizeDialogs: false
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
  })
})
