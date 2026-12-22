export interface SwitchActions {
  // The first tab is whatever the comparison already holds.
  init: () => void
  activate: (id: string) => void
  // To the next tab or the one before; it wraps at both ends.
  step: (delta: number) => void
  // An empty name returns the tab to naming itself.
  rename: (id: string, name: string) => void
  syncActiveTitle: () => void
}
