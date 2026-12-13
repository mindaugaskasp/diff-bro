// The order the toolbar sheds controls under pressure, least important
// first. Sharing goes last and saving never: one click deeper is better
// than half off the screen, but the primary action stays where the hand
// expects it. Pinning a control is a promise that it fits.
export const FOLD_ORDER: readonly string[] = [
  'export-image',
  'copy-diff',
  'toggle-paste',
  'share-current'
]
