// The one file that knows where a diagram is drawn and where the diff
// editor's options are written. The suite beside it is frozen through the
// conversion; only these bindings move.
import { renderMermaid as appRender } from '../../../src/App/RendererProcess/Comparison/renderMermaid'
import { warmMermaid as appWarm } from '../../../src/App/RendererProcess/Comparison/warmMermaid'
import { diffEditorOptions } from '../../../src/Modules/Comparison/Domain/ViewOption/diffEditorOptions'
import { MONACO_THEME } from '../../../src/App/RendererProcess/Editor/monacoTheme'

// The name the app's own editor theme goes by.
export const EDITOR_THEME: string = MONACO_THEME

// A Mermaid source as an SVG; it rejects with Mermaid's own fault for a
// source that does not parse. The mode is light or dark, never a theme.
export const renderMermaid = async (code: string, mode: string): Promise<string> =>
  appRender(code, mode)

// Loads Mermaid before anything needs it; never rejects.
export const warmMermaid = async (): Promise<void> => appWarm()

export interface EditorView {
  readonly isSideBySide: boolean
  readonly shouldIgnoreTrimWhitespace: boolean
  // For a narrow pane: wrapped lines, and one column below a width.
  readonly shouldWrap?: boolean
  readonly inlineBelow?: number
}

// The options a diff editor is created with.
export const editorOptions = (view: EditorView): Readonly<Record<string, unknown>> =>
  diffEditorOptions({ theme: EDITOR_THEME, ...view })
