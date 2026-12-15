// What the login item is told: --hidden rides along so a login launch goes
// straight to the tray. The executable is never part of it; main passes
// its own, and nothing the renderer says can change it.
export function loginItemSettings(openAtLogin: unknown): {
  ['openAtLogin']: boolean
  args: string[]
} {
  return { openAtLogin: openAtLogin === true, args: ['--hidden'] }
}
