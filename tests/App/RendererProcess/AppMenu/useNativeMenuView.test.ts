import { createPinia, setActivePinia } from 'pinia'
import { type EffectScope, effectScope, nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useNativeMenuView } from '../../../../src/App/RendererProcess/AppMenu/useNativeMenuView'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { type RecordingApi, recordingApi } from '../recordingApi'

const held: { scope: EffectScope | null } = { scope: null }

function watchingApi(): RecordingApi {
  const api = recordingApi()
  held.scope = effectScope()
  held.scope.run(useNativeMenuView)
  return api
}

beforeEach(() => {
  setActivePinia(createPinia())
})

afterEach(() => {
  held.scope?.stop()
})

describe('useNativeMenuView', () => {
  it('tells main at once what the window shows', () => {
    useSettingsStore().$patch({ sidebarCollapsed: false, theme: 'light' })
    expect(watchingApi().callsTo('noteMenuView')).toEqual([
      [{ isSidebarHidden: false, isDarkGround: false }]
    ])
  })

  it('tells main again when the sidebar hides or the ground turns dark', async () => {
    const settings = useSettingsStore()
    settings.$patch({ sidebarCollapsed: false, theme: 'light' })
    const api = watchingApi()
    settings.$patch({ sidebarCollapsed: true })
    await nextTick()
    settings.$patch({ theme: 'nord' })
    await nextTick()
    expect(api.callsTo('noteMenuView').slice(1)).toEqual([
      [{ isSidebarHidden: true, isDarkGround: false }],
      [{ isSidebarHidden: true, isDarkGround: true }]
    ])
  })

  it('says nothing for a change the native rows do not name', async () => {
    const settings = useSettingsStore()
    settings.$patch({ theme: 'light' })
    const api = watchingApi()
    settings.$patch({ theme: 'sepia', quickLookShortcut: 'Control+Shift+L' })
    await nextTick()
    expect(api.callsTo('noteMenuView')).toHaveLength(1)
  })
})
