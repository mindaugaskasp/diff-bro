import { describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { rowChooser } from '../../../../src/Modules/QuickLook/Renderer/rowChooser'
import { useLauncherFocus } from '../../../../src/Modules/QuickLook/Renderer/useLauncherFocus'

describe('a tool row that says nothing of its name, panel or group', () => {
  it('opens a tool with an empty name, no panel and no group', () => {
    const convertTool = ref<{ id: string; name: string; panel: string; groupKey: string } | null>(
      null
    )
    const choose = rowChooser({
      results: computed(() => [{ kind: 'command' as const, id: 'json' }]),
      convertTool,
      lastTool: ref(null),
      toggleFold: vi.fn(),
      startCompose: vi.fn(),
      canEdit: computed(() => false),
      editCurrent: vi.fn(),
      openInMain: vi.fn()
    })
    choose(0)
    expect(convertTool.value).toEqual({ id: 'json', name: '', panel: '', groupKey: '' })
  })
})

describe('a click on what is no element', () => {
  it('hands the keyboard back to the band', () => {
    const band = { focus: vi.fn(), reclaim: vi.fn() }
    const focus = useLauncherFocus({
      input: ref(band),
      composeEl: ref(null),
      isComposing: ref(false),
      convertTool: ref(null)
    })
    focus.reclaimKeyboard({ target: null })
    focus.reclaimKeyboard({ target: { closest: 'no function' } })
    expect(band.reclaim).toHaveBeenCalledTimes(2)
  })
})
