import type { Panes } from './Panes'

// Brings a region into view and puts the caret on it.
export function revealRegion(panes: Panes, index: number): void {
  const editor = panes.editors.merged
  const range = editor?.rangeOf(panes.ids.merged[index] ?? '')
  if (editor && range) editor.reveal(range.startLineNumber)
}
