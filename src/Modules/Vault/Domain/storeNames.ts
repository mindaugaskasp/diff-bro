// The window's named stores, each kept as <name>.json. A closed list, not a
// pattern: the name becomes a path, and a legal-looking one is still not a
// store. trusted-keys would rewrite the trust store.
export const STORE_NAMES = [
  'vault',
  'snippets',
  'session',
  'settings',
  'theme',
  'email',
  'onboarding',
  'sidebar',
  'historyPanel',
  'mermaidPreview',
  'editorFont',
  'mergePanes',
  'tools',
  'tagSections',
  'zoom',
  'outputZoom'
] as const
