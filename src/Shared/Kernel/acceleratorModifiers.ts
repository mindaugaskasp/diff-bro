// CommandOrControl stands for Cmd on macOS and Ctrl elsewhere, so one
// stored binding works on every platform. Control is Ctrl alone: the
// Windows default uses it, as Ctrl+Shift+Space is taken there.
export const ACCELERATOR_MODIFIERS: readonly string[] = [
  'CommandOrControl',
  'Control',
  'Alt',
  'Shift',
  'Super'
]
