import { SHIM_MARK } from './shimMark'
import { shQuote } from '../../../../Shared/Kernel/shQuote'

export interface Launcher {
  // The app binary, or Electron's when unpackaged.
  readonly exePath: string
  readonly platform: string
  // The app directory, for an unpackaged run only: without it Electron reads a
  // bare verb as the app to launch.
  readonly entryPath?: string | null | undefined
}

function windowsScript({ exePath, entryPath }: Launcher): string {
  const entry = entryPath ? ` "${entryPath}"` : ''
  return `@echo off\r\nrem ${SHIM_MARK}\r\nstart "" "${exePath}"${entry} %*\r\n`
}

// exec, so the shim leaves no shell behind, and "$@", so a path with spaces
// stays one argument.
export function shimScript(launcher: Launcher): string {
  if (launcher.platform === 'win32') return windowsScript(launcher)
  const entry = launcher.entryPath ? ` ${shQuote(launcher.entryPath)}` : ''
  return `#!/bin/sh\n# ${SHIM_MARK}\nexec ${shQuote(launcher.exePath)}${entry} "$@"\n`
}
