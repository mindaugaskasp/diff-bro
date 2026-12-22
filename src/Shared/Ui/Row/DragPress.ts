// What a drag of a row reads off its event.
export interface DragPress {
  readonly ['dataTransfer']?: {
    readonly ['setData']: (format: string, text: string) => void
    dropEffect: string
  } | null
  readonly clientY: number
  readonly currentTarget?: unknown
  preventDefault: () => void
}
