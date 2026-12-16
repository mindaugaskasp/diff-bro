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

// Electron cannot write the real CF_HDROP; this subprocess is fenced by hard
// rule 7. By absolute path: a bare name is searched for in the working directory first.
export function windowsFileDropListCommand(systemRoot: string | undefined): Command {
  const root = systemRoot ?? String.raw`C:\Windows`
  return {
    command: `${root}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`,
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
