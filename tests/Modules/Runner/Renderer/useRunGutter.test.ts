import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import type { LineRange } from '../../../../src/Modules/Runner/Domain/Line/LineRange'
import {
  type GutterOptions,
  type RunGutter,
  useRunGutter
} from '../../../../src/Modules/Runner/Renderer/useRunGutter'
import { mountedIn } from '../../../Shared/Ui/mountedIn'
import { type FakeEditor, gutterEditor } from './gutterEditor'
import type { GutterEditor } from '../../../../src/Modules/Runner/Renderer/GutterEditor'

interface Given {
  readonly editor: () => GutterEditor | null
  readonly lineRangeFor?: (line: number) => LineRange | null
}

const unmounts: (() => void)[] = []

function gutterOver(given: Given): { gutter: RunGutter; ready: GutterOptions['ready'] } {
  const ready = ref(true)
  const options: GutterOptions = {
    editorInstance: given.editor,
    lineHeightOf: () => 20,
    ready,
    runnableLines: ref(new Set([2, 3])),
    lineRangeFor: given.lineRangeFor ?? ((line): LineRange => ({ firstLine: 1, lastLine: line })),
    startLine: (): void => undefined
  }
  const mounted = mountedIn(() => useRunGutter(options))
  unmounts.push(mounted.unmount)
  return { gutter: mounted.answer, ready }
}

describe('useRunGutter', () => {
  let editor: FakeEditor = gutterEditor()

  beforeEach(() => {
    vi.useFakeTimers()
    editor = gutterEditor()
  })

  afterEach(() => {
    for (const unmount of unmounts.splice(0)) unmount()
    vi.useRealTimers()
  })

  it('shows no button on a line that can run but has nothing a press would run', () => {
    const { gutter } = gutterOver({ editor: () => editor, lineRangeFor: () => null })
    editor.hover(2)
    expect(gutter.spot.value).toBeNull()
  })

  it('starts the grace again when the pointer leaves a second time', () => {
    const { gutter } = gutterOver({ editor: () => editor })
    editor.hover(2)
    editor.leaveMouse()
    vi.advanceTimersByTime(100)
    editor.leaveMouse()
    vi.advanceTimersByTime(100)
    expect(gutter.spot.value?.line).toBe(2)
    vi.advanceTimersByTime(20)
    expect(gutter.spot.value).toBeNull()
  })

  it('listens to nothing while ready comes before the editor, and binds once it is there', async () => {
    let shown: FakeEditor | null = null
    const { gutter, ready } = gutterOver({ editor: () => shown })
    editor.hover(2)
    expect(gutter.spot.value).toBeNull()
    shown = editor
    ready.value = false
    await nextTick()
    ready.value = true
    await nextTick()
    editor.hover(3)
    expect(gutter.spot.value?.line).toBe(3)
  })
})
