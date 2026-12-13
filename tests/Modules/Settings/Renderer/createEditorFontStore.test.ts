import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { createEditorFontStore } from '../../../../src/Modules/Settings/Renderer/createEditorFontStore'

describe('the face of the editor, where nothing usable was kept', () => {
  it('is the default', () => {
    setActivePinia(createPinia())
    const kept: unknown[] = []
    const useFonts = createEditorFontStore({
      restore: () => null,
      persist: (_name, state): void => void kept.push(state)
    })
    expect(useFonts().family).toBe('')
    useFonts().setFamily('Menlo')
    expect(kept).toEqual([{ family: 'Menlo' }])
  })
})
