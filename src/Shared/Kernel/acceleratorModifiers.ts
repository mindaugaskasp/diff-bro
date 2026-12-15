// CommandOrControl stands for Cmd on macOS and Ctrl elsewhere, so one
// stored binding works on every platform. Control is Ctrl alone, which
// the Windows and Linux default uses.
export const ACCELERATOR_MODIFIERS: readonly string[] = [
  'CommandOrControl',
  'Control',
  'Alt',
  'Shift',
  'Super'
]
