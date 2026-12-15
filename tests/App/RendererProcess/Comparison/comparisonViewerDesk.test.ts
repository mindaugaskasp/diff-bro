import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { comparisonViewerDesk } from '../../../../src/App/RendererProcess/Comparison/comparisonViewerDesk'
import { diagramDesk } from '../../../../src/App/RendererProcess/Comparison/diagramDesk'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { cameraScroller } from '../../../../src/Modules/ImageExport/renderer'
import { mountedIn } from '../../../Shared/Ui/mountedIn'
import { recordingApi } from '../recordingApi'

beforeEach(() => {
  setActivePinia(createPinia())
  cameraScroller.register(null)
})

describe('comparisonViewerDesk', () => {
  it('reaches the comparison, its diagrams and main own stream channels', () => {
    const api = recordingApi()
    expect(comparisonViewerDesk.comparison()).toBe(useDiffStore())
    expect(comparisonViewerDesk.diagrams).toBe(diagramDesk)
    expect(comparisonViewerDesk.streams).toBe(window.api)
    expect(api.calls).toEqual([])
  })

  it('draws at the window zoom, and at its own size while there is none', () => {
    const shell = useUiStore()
    shell.diffZoom = 1.25
    expect(comparisonViewerDesk.zoom()).toBe(1.25)
    Reflect.set(shell, 'diffZoom', null)
    expect(comparisonViewerDesk.zoom()).toBe(1)
  })

  it('points the picture at the viewer while it is mounted', () => {
    const { unmount } = mountedIn(() => {
      comparisonViewerDesk.captureRegion(ref(document.createElement('div')))
      return 'capturing'
    })
    expect(cameraScroller.current()).not.toBeNull()
    unmount()
    expect(cameraScroller.current()).toBeNull()
  })
})

describe('diagramDesk', () => {
  it('draws a diagram dark on a dark theme and light on a light one', () => {
    const settings = useSettingsStore()
    Reflect.set(settings, 'theme', 'dark')
    const isDarkOnDark = diagramDesk.isDarkApp()
    Reflect.set(settings, 'theme', 'light')
    expect([isDarkOnDark, diagramDesk.isDarkApp()]).toEqual([true, false])
  })
})
