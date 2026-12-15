// Main, by what binding the quick look-up asks of it, and the platform
// the binding is shown for.
export interface ShortcutDesk {
  readonly isMac: boolean
  readonly defaultShortcut: string
  // Main owns the registration with the system: it says whether the
  // binding was taken, and why not.
  register: (accelerator: string) => Promise<{ ok: boolean; error?: string }>
  // While a binding is being captured, the one in force is silenced.
  silence: (isCapturing: boolean) => void
}
