// What every pane of a merge is made with. No completions while resolving:
// the suggest widget offers words from the file itself, and it swallows the
// Enter that was meant to be a newline.
export const MERGE_EDITOR_OPTIONS = {
  // The editor types through EditContext by default; paste and focus need
  // the textarea.
  editContext: false,
  automaticLayout: true,
  minimap: { enabled: false },
  overviewRulerBorder: false,
  hideCursorInOverviewRuler: true,
  scrollbar: { useShadows: false },
  scrollBeyondLastLine: false,
  contextmenu: false,
  fontSize: 12.5,
  quickSuggestions: false,
  suggestOnTriggerCharacters: false,
  wordBasedSuggestions: 'off',
  acceptSuggestionOnEnter: 'off',
  parameterHints: { enabled: false }
} as const
