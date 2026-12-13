import type { Setup } from './Setup'

export interface Launch {
  readonly exePath: string
  // The app directory, for an unpackaged run only.
  readonly appPath: string | null
}

// The app binary, never the PATH shim: on Windows the shim drops stdio.
export function claudeSetup({ exePath, appPath }: Launch): Setup {
  const args = appPath === null ? ['mcp'] : [appPath, 'mcp']
  const quoted = [exePath, ...args].map((word) => JSON.stringify(word)).join(' ')
  return {
    command: exePath,
    args,
    cli: `claude mcp add --scope user diffbro -- ${quoted}`,
    desktopJson: JSON.stringify({ mcpServers: { diffbro: { command: exePath, args } } }, null, 2)
  }
}
