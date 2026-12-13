import * as monaco from 'monaco-editor'

type Editor = monaco.editor.IStandaloneCodeEditor

interface Marked {
  readonly text: string
  readonly start: number
  readonly end: number
}

interface Editing {
  readonly editor: Editor
  readonly model: monaco.editor.ITextModel
  readonly selection: monaco.Selection
}

const editingOf = (editor: Editor | null): Editing | null => {
  const model = editor?.getModel()
  const selection = editor?.getSelection()
  return editor && model && selection ? { editor, model, selection } : null
}

// Monaco's selection as flat offsets, a pure transform run as one undo
// step, and the selection put back.
export function applyTransform(
  editor: Editor | null,
  transform: (marked: Marked) => Marked | null
): void {
  const editing = editingOf(editor)
  if (!editing) return
  const { model, selection } = editing
  const next = transform({
    text: model.getValue(),
    start: model.getOffsetAt(selection.getStartPosition()),
    end: model.getOffsetAt(selection.getEndPosition())
  })
  if (!next) return
  editing.editor.pushUndoStop()
  editing.editor.executeEdits('toolbar', [{ range: model.getFullModelRange(), text: next.text }])
  editing.editor.pushUndoStop()
  editing.editor.setSelection(
    monaco.Selection.fromPositions(model.getPositionAt(next.start), model.getPositionAt(next.end))
  )
  editing.editor.focus()
}
