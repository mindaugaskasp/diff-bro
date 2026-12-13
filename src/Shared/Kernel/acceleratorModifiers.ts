// CommandOrControl stands for Cmd on macOS and Ctrl elsewhere, so one
// stored binding works on every platform.
export const ACCELERATOR_MODIFIERS: readonly string[] = [
  'CommandOrControl',
  'Alt',
  'Shift',
  'Super'
]
