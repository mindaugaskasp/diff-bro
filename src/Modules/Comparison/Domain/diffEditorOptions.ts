export interface DiffEditorView {
  // The name the app's own editor theme is defined under before the editor
  // is built: a stock theme ignores the palette.
  readonly theme: string
  readonly isSideBySide: boolean
  readonly shouldIgnoreTrimWhitespace: boolean
  // For a narrow pane, never the comparison: wrapped lines, and one
  // column below a width.
  readonly shouldWrap?: boolean | undefined
  readonly inlineBelow?: number | undefined
}

// The editor goes to one column on its own below a breakpoint, whatever
// it was asked: the comparison's panes are narrower than that at the
// window's smallest size, so split view did nothing while its box stayed
// ticked. It is told a breakpoint only by a pane that wants one.
function inlineOptions(inlineBelow: number): Record<string, unknown> {
  if (inlineBelow === 0) return { useInlineViewWhenSpaceIsLimited: false }
  return { useInlineViewWhenSpaceIsLimited: true, renderSideBySideInlineBreakpoint: inlineBelow }
}

// The options a diff editor is created with. No font size: the editor's
// own default differs by platform, and the viewer reads it back to zoom
// from.
export function diffEditorOptions(view: DiffEditorView): Record<string, unknown> {
  const wrap = view.shouldWrap === true ? 'on' : 'off'
  return {
    theme: view.theme,
    automaticLayout: true,
    readOnly: true,
    // The editor types through EditContext by default; paste, focus and
    // the input tests need the textarea.
    editContext: false,
    originalEditable: false,
    renderSideBySide: view.isSideBySide,
    ...inlineOptions(view.inlineBelow ?? 0),
    wordWrap: wrap,
    diffWordWrap: wrap,
    ignoreTrimWhitespace: view.shouldIgnoreTrimWhitespace,
    scrollBeyondLastLine: false,
    contextmenu: false,
    scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10, useShadows: false },
    minimap: { enabled: false },
    // The change map hangs off the modified side only, which made its
    // scrollbar three times the other's width.
    renderOverviewRuler: false
  }
}
