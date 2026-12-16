// The agent shell exports ELECTRON_RUN_AS_NODE, which turns Electron into plain Node.
export function electronEnv(extra: Readonly<Record<string, string>>): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, ...extra }
  delete env['ELECTRON_RUN_AS_NODE']
  return env
}
