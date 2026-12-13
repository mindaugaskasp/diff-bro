import type * as monaco from 'monaco-editor'
import type { Pane } from '../../../Modules/ImageExport/renderer'

// A pane of the editor, by what a picture asks of it.
export function editorPane(editor: monaco.editor.ICodeEditor): Pane {
  return {
    selection: (): ReturnType<Pane['selection']> => {
      const picked = editor.getSelection()
      return (
        picked && {
          startLine: picked.startLineNumber,
          endLine: picked.endLineNumber,
          isEmpty: picked.isEmpty()
        }
      )
    },
    topOfLine: (line) => editor.getTopForLineNumber(line),
    scrollHeight: () => editor.getScrollHeight(),
    viewHeight: () => editor.getLayoutInfo().height,
    scrollTop: () => editor.getScrollTop(),
    scrollTo: (top): void => {
      editor.setScrollTop(top)
    },
    element: () => editor.getDomNode(),
    onSelectionChange: (listener): void => {
      editor.onDidChangeCursorSelection(listener)
    }
  }
}
