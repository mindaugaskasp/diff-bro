import { describe, expect, it } from 'vitest'
import StorageSettings from '../../../../../src/Modules/Settings/Renderer/Components/StorageSettings.vue'
import type { FolderPlace } from '../../../../../src/Modules/Settings/Renderer/FolderPlace'
import type { StorageFolder } from '../../../../../src/Modules/Settings/Renderer/StorageFolder'
import { type Mounted, type PropsOf, mountComponent } from '../../../../Shared/Ui/mountComponent'
import { backupShelfOf } from './backupShelfOf'
import { settingsStoreOver } from './settingsStoreOver'

function storageFolder(place: FolderPlace | null): { folder: StorageFolder; asked: string[] } {
  const asked: string[] = []
  return {
    asked,
    folder: {
      place: async () => Promise.resolve(place),
      choose: async (): Promise<void> => {
        asked.push('choose')
        return Promise.resolve()
      },
      reset: async (): Promise<void> => {
        asked.push('reset')
        return Promise.resolve()
      },
      reveal: (): void => {
        asked.push('reveal')
      }
    }
  }
}

type Shown = Mounted<PropsOf<typeof StorageSettings>>

const buttonNamed = (shown: Shown, name: string): HTMLElement => {
  const found = shown.findAll('button').find((button) => button.textContent.trim() === name)
  if (!found) throw new Error(`no button named ${name}`)
  return found
}

describe('StorageSettings', () => {
  it('shows a moved data folder, which can go back to the default', async () => {
    const { store } = settingsStoreOver()
    const main = storageFolder({ dir: '/data/elsewhere', isDefault: false })
    const shown = mountComponent(StorageSettings, {
      store,
      folder: main.folder,
      shelf: backupShelfOf([]).shelf
    })
    await shown.settle()
    expect(shown.find('.path code').textContent).toBe('/data/elsewhere')
    expect(shown.findAll('.badge')).toHaveLength(0)
    buttonNamed(shown, 'Use default').click()
    await shown.settle()
    buttonNamed(shown, 'Change folder…').click()
    await shown.settle()
    buttonNamed(shown, 'Show in folder').click()
    expect(main.asked).toEqual(['reset', 'choose', 'reveal'])
  })

  it('marks the default folder, and keeps the path empty until main names one', async () => {
    const { store } = settingsStoreOver()
    const shown = mountComponent(StorageSettings, {
      store,
      folder: storageFolder(null).folder,
      shelf: backupShelfOf([]).shelf
    })
    await shown.settle()
    expect(shown.find('.path code').textContent).toBe('')
    expect(shown.find('.badge').textContent).toBe('default')
    expect(buttonNamed(shown, 'Use default').hasAttribute('disabled')).toBe(true)
  })
})
