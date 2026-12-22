export interface DragTarget {
  readonly ['setData']: (flavour: string, text: string) => void
  effectAllowed: string
}
