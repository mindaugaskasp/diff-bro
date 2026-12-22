import { afterEach } from 'vitest'
import { type Ref, ref } from 'vue'
import type { RunnerStore } from '../../../../src/Modules/Runner/Renderer/RunnerStore'
import { useSnippetRun } from '../../../../src/Modules/Runner/Renderer/useSnippetRun'
import { mountedIn } from '../../../Shared/Ui/mountedIn'
import type { SnippetRun } from '../../../../src/Modules/Runner/Renderer/SnippetRun'

interface Draft {
  readonly language: Ref<string>
  readonly content: Ref<string>
  readonly secret: Ref<unknown>
}

export interface Tab {
  readonly snippetRun: SnippetRun
  readonly draft: Draft
  readonly copied: string[]
  readonly kept: string[]
  // What the clipboard answers the next copy.
  readonly clipboard: { isWorking: boolean }
}

export interface TabOptions {
  readonly language?: string
  readonly content?: string
}

const unmounts: (() => void)[] = []

afterEach(() => {
  for (const unmount of unmounts.splice(0)) unmount()
})

// One snippet tab's hold on running, over a store, with a clipboard and a
// library that remember what they were given.
export function snippetTab(store: RunnerStore, options: TabOptions = {}): Tab {
  const draft: Draft = {
    language: ref(options.language ?? 'python'),
    content: ref(options.content ?? 'print(1)\nprint(2)'),
    secret: ref(false)
  }
  const copied: string[] = []
  const kept: string[] = []
  const clipboard = { isWorking: true }
  const mounted = mountedIn(() =>
    useSnippetRun({
      store,
      copyText: (text) => {
        copied.push(text)
        return Promise.resolve({ ok: clipboard.isWorking })
      },
      keepAsSnippet: (text): void => {
        kept.push(text)
      },
      tab: { id: 'tab-1' },
      draft,
      editing: { id: 'snippet-1' },
      editorInstance: () => null,
      lineHeightOf: () => 20,
      ready: ref(true)
    })
  )
  unmounts.push(mounted.unmount)
  return { snippetRun: mounted.answer, draft, copied, kept, clipboard }
}
