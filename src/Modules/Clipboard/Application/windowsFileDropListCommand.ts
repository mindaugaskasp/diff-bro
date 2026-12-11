import { WIN_CLIP_PATH_ENV } from './winClipPathEnv'

export interface Command {
  readonly command: string
  readonly args: string[]
}

// Constant: the one variable, the path, arrives through the environment.
const SCRIPT = [
  'Add-Type -AssemblyName System.Windows.Forms',
  '$paths = New-Object System.Collections.Specialized.StringCollection',
  `$paths.Add($env:${WIN_CLIP_PATH_ENV}) | Out-Null`,
  '[System.Windows.Forms.Clipboard]::SetFileDropList($paths)'
].join('\n')

// A shell paste on Windows needs the predefined CF_HDROP, which Electron cannot
// write: writeBuffer('CF_HDROP') registers a private format of the same name,
// and each writeBuffer replaces the whole clipboard, so a descriptor pair never
// coexists. PowerShell's SetFileDropList writes the real one. A fenced
// subprocess hand-off (hard rule 7): the path is computed in main.
export function windowsFileDropListCommand(): Command {
  return {
    command: 'powershell.exe',
    args: [
      '-NoProfile',
      '-NonInteractive',
      // Clipboard APIs need a single-threaded apartment.
      '-STA',
      '-EncodedCommand',
      Buffer.from(SCRIPT, 'utf16le').toString('base64')
    ]
  }
}
