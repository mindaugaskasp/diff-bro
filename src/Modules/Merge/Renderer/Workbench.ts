import type { MergeEditor } from './MergeEditor'

// What makes the panes' editors, which is the app's.
export interface Workbench {
  readonly createEditor: (
    ...given: [element: HTMLElement, text: string, isReadOnly: boolean]
  ) => MergeEditor
  // The theme in use: read so a change of it repaints the baked colours.
  readonly theme: () => unknown
  readonly applyTheme: () => void
}
