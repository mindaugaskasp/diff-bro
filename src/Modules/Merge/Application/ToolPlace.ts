// Where the launchers go and what they launch. Unpackaged, the executable is
// Electron itself, so the app's entry travels with it.
export interface ToolPlace {
  readonly diffLauncher: string
  readonly mergeLauncher: string
  readonly executable: string
  readonly entry: string | null
}
