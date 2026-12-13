import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import type { FolderPlace } from '../../../../src/Modules/Settings/Renderer/FolderPlace'
import { useFolderPlace } from '../../../../src/Modules/Settings/Renderer/useFolderPlace'
import { mountedIn } from '../../../Shared/Ui/mountedIn'

const settle = async (): Promise<void> => {
  await nextTick()
  await Promise.resolve()
}

describe('where a folder of the app is', () => {
  it('asks main on mount and shows the folder it names', async () => {
    const { answer, unmount } = mountedIn(() =>
      useFolderPlace(async () => Promise.resolve({ dir: '/logs', isDefault: false }))
    )
    expect(answer.dir.value).toBe('')
    expect(answer.isDefault.value).toBe(true)
    await settle()
    expect(answer.dir.value).toBe('/logs')
    expect(answer.isDefault.value).toBe(false)
    unmount()
  })

  it('asks again on refresh, after the folder moved', async () => {
    const places: FolderPlace[] = [
      { dir: '/a', isDefault: true },
      { dir: '/b', isDefault: false }
    ]
    const { answer, unmount } = mountedIn(() =>
      useFolderPlace(async () => Promise.resolve(places.shift() ?? null))
    )
    await settle()
    await answer.refresh()
    expect(answer.dir.value).toBe('/b')
    expect(answer.isDefault.value).toBe(false)
    unmount()
  })

  it('keeps what it shows where main says nothing readable', async () => {
    const { answer, unmount } = mountedIn(() => useFolderPlace(async () => Promise.resolve(null)))
    await settle()
    expect(answer.dir.value).toBe('')
    expect(answer.isDefault.value).toBe(true)
    unmount()
  })
})
