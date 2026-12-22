import type { CopyText } from '../../../Shared/Ports/CopyText'
import type { GutterEditor } from './GutterEditor'
import type { RunnerStore } from './RunnerStore'
import type { Ref } from 'vue'

export interface SnippetRunOptions {
  readonly store: RunnerStore
  readonly copyText: CopyText
  // Keeps a run's output as a new snippet.
  readonly keepAsSnippet: (text: string) => void
  readonly tab: { readonly id: string }
  // What is on screen, saved or not.
  readonly draft: {
    readonly language: Ref<string>
    readonly content: Ref<string>
    readonly secret: Ref<unknown>
  }
  readonly editing: { readonly id?: string | null }
  readonly editorInstance: () => GutterEditor | null
  readonly lineHeightOf: (editor: GutterEditor) => number
  readonly ready: Ref<boolean>
}
