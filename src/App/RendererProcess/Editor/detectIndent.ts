import type * as monaco from 'monaco-editor'
import { indentStyleFor } from '../../../Shared/Kernel/indentStyleFor'

// The language's indent, unless the code already has one: detection keeps
// what is there.
export function detectIndent(
  editor: Pick<monaco.editor.IStandaloneCodeEditor, 'getModel'>,
  language: string
): void {
  const style = indentStyleFor(language)
  editor.getModel()?.detectIndentation(style.insertSpaces, style.tabSize)
}
