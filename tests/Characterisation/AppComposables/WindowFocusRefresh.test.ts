import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useSettingsStore } from '../../../src/App/RendererProcess/Settings/useSettingsStore'
import { mountWith } from '../SharedUi/harness'
import { useWindowFocusRefresh } from './subject'

const mounted = { unmount: (): void => undefined }

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})
afterEach(() => {
  mounted.unmount()
  mounted.unmount = (): void => undefined
})

const spies = (): { reread: unknown; rolled: unknown } => ({
  reread: vi.spyOn(useDiffStore(), 'refreshFromDisk').mockResolvedValue(),
  rolled: vi.spyOn(useSettingsStore(), 'resolveActiveTheme').mockReturnValue()
})

const counts = (): number[] => [
  vi.mocked(useDiffStore().refreshFromDisk).mock.calls.length,
  vi.mocked(useSettingsStore().resolveActiveTheme).mock.calls.length
]

describe('the window coming back into focus', () => {
  it('re-reads the compared files and rolls the daily theme over', () => {
    spies()
    mounted.unmount = mountWith(() => {
      useWindowFocusRefresh()
    })
    window.dispatchEvent(new Event('focus'))
    window.dispatchEvent(new Event('focus'))
    expect(counts()).toEqual([2, 2])
  })

  it('does nothing before it is mounted or once it is unmounted', () => {
    spies()
    window.dispatchEvent(new Event('focus'))
    mounted.unmount = mountWith(() => {
      useWindowFocusRefresh()
    })
    mounted.unmount()
    mounted.unmount = (): void => undefined
    window.dispatchEvent(new Event('focus'))
    expect(counts()).toEqual([0, 0])
  })
})
