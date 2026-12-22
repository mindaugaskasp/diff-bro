import type { DiffEditor } from './DiffEditor'
import type { EditorView } from './EditorView'

// Makes the editor in an element. It is asked for in a component's setup,
// since the editor follows the app's zoom, typeface and theme.
export interface DiffWorkbench {
  open: (host: HTMLElement, view: EditorView) => DiffEditor
}
