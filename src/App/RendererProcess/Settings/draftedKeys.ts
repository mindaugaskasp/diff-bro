// Every file a Settings control writes. Acts outside the app (moving the data
// folder, installing the CLI, starting at login) are not drafts.
export const DRAFTED_KEYS = [
  'settings',
  'theme',
  'editorFont',
  'onboarding',
  'email',
  'zoom'
] as const
