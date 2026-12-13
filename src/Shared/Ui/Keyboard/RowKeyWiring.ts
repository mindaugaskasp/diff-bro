export interface RowKeyWiring {
  readonly count: () => number
  readonly selected: { ['value']: number }
  readonly onChoose: (row: number) => void
  readonly onDismiss: () => void
  readonly onCopy?: (row: number) => void
  // Cmd or Ctrl and Enter: the row in the main window.
  readonly onOpen?: (row: number) => void
  readonly onNew?: () => void
  // Whether the right arrow or the left one did something.
  readonly hasExpanded?: () => boolean
  readonly hasCollapsed?: () => boolean
  readonly isSelectable?: (row: number) => boolean
}
