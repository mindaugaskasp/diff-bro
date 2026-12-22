import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useTabRun } from '../../../../src/App/RendererProcess/Runner/useTabRun'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { mountedIn } from '../../../Shared/Ui/mountedIn'
import { recordingApi } from '../recordingApi'
import type { GutterEditor } from '../../../../src/Modules/Runner/Renderer/GutterEditor'
import type { Hover } from '../../../../src/Modules/Runner/Renderer/Hover'

const LINE_HEIGHT = 19
const ENABLED = { ok: true, value: { python: { isEnabled: true } } }

beforeEach(() => {
  setActivePinia(createPinia())
})

function hoverableEditor(): { editor: GutterEditor; hover: (line: number) => void } {
  const moves: ((event: Hover) => void)[] = []
  const none = { dispose: (): void => undefined }
  const editor: GutterEditor = {
    onMouseMove: (listener) => {
      moves.push(listener)
      return none
    },
    onMouseLeave: () => none,
    onDidScrollChange: () => none,
    ['getDomNode']: () => null,
    ['getLayoutInfo']: () => ({ lineNumbersLeft: 4, lineNumbersWidth: 20 }),
    ['getTopForLineNumber']: (line) => line * LINE_HEIGHT,
    ['getScrollTop']: () => 0,
    ['getOption']: () => LINE_HEIGHT
  }
  const hover = (line: number): void => {
    for (const move of moves) move({ target: { position: { lineNumber: line } } })
  }
  return { editor, hover }
}

function tabRun(editor: GutterEditor): ReturnType<typeof useTabRun> {
  const draft = { language: ref('python'), content: ref('print(1)'), secret: ref(null) }
  return mountedIn(() =>
    useTabRun({
      tab: { id: 'tab-1' },
      draft,
      editing: { id: null },
      editorInstance: () => editor,
      ready: ref(true)
    })
  ).answer
}

describe('useTabRun', () => {
  it('sizes the gutter button to the editor line height', async () => {
    recordingApi({ runnerStatus: async () => Promise.resolve(ENABLED) })
    const { editor, hover } = hoverableEditor()
    const run = tabRun(editor)
    await run.store.load()
    hover(1)
    expect(run.gutter.spot.value?.height).toBe(LINE_HEIGHT)
  })

  it('keeps a run output as a new plain-text snippet', () => {
    recordingApi()
    const run = tabRun(hoverableEditor().editor)
    run.keepAsSnippet('1\n')
    expect(useSnippetStore().editingSnippet).toMatchObject({
      id: null,
      initialContent: '1\n',
      initialLanguage: 'plaintext'
    })
  })
})
