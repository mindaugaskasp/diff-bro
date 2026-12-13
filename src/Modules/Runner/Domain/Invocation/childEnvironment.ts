type Environment = Readonly<Record<string, string | undefined>>

// The variables Electron runs under are not the script's to inherit.
export function childEnvironment(environment: Environment): Record<string, string | undefined> {
  return Object.fromEntries(
    Object.entries(environment).filter(([name]) => !name.startsWith('ELECTRON_'))
  )
}
