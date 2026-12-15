// Every token the editor's theme is read from, so that one probe reads
// them in a single pass.
export const EDITOR_THEME_TOKENS = [
  '--bg',
  '--text',
  '--text-dim',
  '--border',
  '--accent',
  '--diff-add-line',
  '--diff-del-line',
  '--diff-add-text',
  '--diff-del-text'
] as const
