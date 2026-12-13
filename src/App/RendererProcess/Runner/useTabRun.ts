import * as monaco from 'monaco-editor'
import { useSnippetRun } from '../../../Modules/Runner/renderer'
import { useSnippetStore } from '../Snippets/useSnippetStore'
import { copyText } from '../Clipboard/copyText'
import { useRunnerStore } from './useRunnerStore'

type Options = Parameters<typeof useSnippetRun>[0]
type Tab = Pick<Options, 'tab' | 'draft' | 'editing' | 'editorInstance' | 'ready'>

// One snippet tab's run controls, over the app's own stores: a run's output is
// kept as a plain-text snippet.
export function useTabRun(tab: Tab): ReturnType<typeof useSnippetRun> {
  const snippets = useSnippetStore()
  return useSnippetRun({
    ...tab,
    store: useRunnerStore(),
    lineHeightOf: (editor) => Number(editor.getOption(monaco.editor.EditorOption.lineHeight)),
    copyText,
    keepAsSnippet: (text): void => {
      snippets.startNewSnippetFrom(text, 'plaintext')
    }
  })
}
