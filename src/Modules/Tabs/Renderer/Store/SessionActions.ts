export interface SessionActions {
  saveSession: () => Promise<void>
  // How many tabs came back.
  restoreSession: () => Promise<number>
  // Switched off, what is stored already is forgotten.
  setRestoreSession: (isOn: boolean) => void
}
