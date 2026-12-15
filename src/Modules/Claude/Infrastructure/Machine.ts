// Where the Claude apps are looked for.
export interface Machine {
  readonly home: string
  readonly platform: string
  // Windows' roaming application folder, when the environment names one.
  readonly roaming?: string | undefined
}
