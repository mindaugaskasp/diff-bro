export interface CloseActions {
  close: (id: string) => void
  // In one pass: one at a time would draw the comparison once per tab.
  closeMany: (ids: readonly string[]) => void
  requestClose: (id: string) => void
  requestActiveClose: () => void
  // Asks once about whatever unsaved work the set holds.
  requestCloseMany: (ids: readonly string[]) => void
  requestMenuAction: (anchorId: string, action: string) => void
  confirmClose: () => void
  cancelClose: () => void
  confirmEvict: () => void
  cancelEvict: () => void
}
