const TOOLS_PYTHONS = [
  '/Library/Developer/CommandLineTools/usr/bin/python3',
  '/Applications/Xcode.app/Contents/Developer/usr/bin/python3'
]

export interface TrapRules {
  readonly platform: string
  readonly isProgram: (path: string) => boolean
}

// Running either opens an installer: the Microsoft Store's alias, or the
// python3 macOS ships while Apple's tools are missing.
export function isTrap(path: string, { platform, isProgram }: TrapRules): boolean {
  if (platform === 'win32') return /[\\/]WindowsApps[\\/]/i.test(path)
  if (platform !== 'darwin' || path !== '/usr/bin/python3') return false
  return !TOOLS_PYTHONS.some((tools) => isProgram(tools))
}
