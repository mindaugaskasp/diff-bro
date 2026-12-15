type Environment = Readonly<Record<string, string | undefined>>

// The environment an invocation gets. Every inherited GIT_ variable is
// dropped: GIT_DIR, GIT_INDEX_FILE and the like each point git at something
// other than the repository main chose, on behalf of whoever launched the app.
export function gitEnvironment(inherited: Environment): Record<string, string | undefined> {
  const kept = Object.entries(inherited).filter(([name]) => !name.startsWith('GIT_'))
  return { ...Object.fromEntries(kept), GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' }
}
