import * as monaco from 'monaco-editor'
import { detectIndent } from './detectIndent'

type Editor = Pick<monaco.editor.IStandaloneCodeEditor, 'getModel'>

export function setEditorLanguage(editor: Editor, language: string): void {
  const model = editor.getModel()
  if (model) monaco.editor.setModelLanguage(model, language)
  detectIndent(editor, language)
}
