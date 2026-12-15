// Whether a dialog holds the window, as the cards wait for a quiet moment.
export interface DialogDesk {
  readonly isDialogOpen: () => boolean
}
