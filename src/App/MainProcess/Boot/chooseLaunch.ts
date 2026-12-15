import { app } from 'electron'
import { boot } from './boot'
import type { CLI } from '../Cli/cli'
import { isDebugLaunch } from './isDebugLaunch'
import { startMcp } from '../Claude/startMcp'

type Launch = ReturnType<typeof CLI.parse>

export function chooseLaunch(cold: Launch): void {
  // DevTools would drive the renderer and window.api; e2e runs unpackaged and needs the port.
  if (app.isPackaged && isDebugLaunch((name) => app.commandLine.hasSwitch(name))) {
    app.exit(1)
    return
  }
  if (cold.command?.name === 'mcp') {
    startMcp()
    return
  }
  void boot(cold)
}
