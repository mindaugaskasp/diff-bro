interface ProgramOptions {
  readonly env: Readonly<Record<string, string | undefined>>
  readonly timeout: number
}

// Runs a program with a fixed argv and no shell. Rejects when it cannot run or fails.
export type ProgramRunner = (
  command: string,
  args: readonly string[],
  options: ProgramOptions
) => Promise<void>
