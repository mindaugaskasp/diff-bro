// The one file that knows where a diagram is drawn and where the diff
// editor's options are written. The suite beside it is frozen through the
// conversion; only these bindings move.
import { MONACO_THEME } from '../../../src/renderer/src/composables/useMonacoTheme.js'
import * as legacyMermaid from '../../../src/renderer/src/composables/useMermaid.js'
import { diffEditorOptions as legacyOptions } from '../../../src/renderer/src/utils/diffEditorOptions.js'

// The name the app's own editor theme goes by.
export const EDITOR_THEME: string = MONACO_THEME

// A Mermaid source as an SVG; it rejects with Mermaid's own fault for a
// source that does not parse. The mode is light or dark, never a theme.
export const renderMermaid = async (code: string, mode: string): Promise<string> =>
  (legacyMermaid.renderMermaid as (code: string, mode: string) => Promise<string>)(code, mode)

// Loads Mermaid before anything needs it; never rejects.
export const warmMermaid = async (): Promise<void> => {
  await (legacyMermaid.warmMermaid as () => Promise<unknown>)()
}

export interface EditorView {
  readonly isSideBySide: boolean
  readonly shouldIgnoreTrimWhitespace: boolean
  // For a narrow pane: wrapped lines, and one column below a width.
  readonly shouldWrap?: boolean
  readonly inlineBelow?: number
}

// The options a diff editor is created with.
export function editorOptions(view: EditorView): Readonly<Record<string, unknown>> {
  const { isSideBySide, shouldIgnoreTrimWhitespace, shouldWrap, inlineBelow } = view
  return (legacyOptions as (view: object) => Record<string, unknown>)({
    renderSideBySide: isSideBySide,
    ignoreTrimWhitespace: shouldIgnoreTrimWhitespace,
    wrap: shouldWrap,
    inlineBelow
  })
}
