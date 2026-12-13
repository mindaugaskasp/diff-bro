import type * as monaco from 'monaco-editor'

// setValue wipes the undo stack; a replacement over text there stays
// undoable.
export function replaceKeepingUndo(
  editor: monaco.editor.IStandaloneCodeEditor,
  text: string
): void {
  const model = editor.getModel()
  if (!model?.getValue()) {
    editor.setValue(text)
    return
  }
  editor.pushUndoStop()
  const isApplied = editor.executeEdits('replace', [{ range: model.getFullModelRange(), text }])
  if (isApplied) editor.pushUndoStop()
  else editor.setValue(text)
}
