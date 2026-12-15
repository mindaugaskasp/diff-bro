import { posix, win32 } from 'node:path'
import type { Machine } from './Machine'

const WINDOWS = String.raw`C:\Windows`

// A Dock launch on macOS gets a PATH without Homebrew, so its folders are named outright.
function darwinFolders({ language, home }: Machine): string[] {
  const shared = ['/opt/homebrew/bin', '/usr/local/bin']
  if (language === 'curl') {
    return ['/opt/homebrew/opt/curl/bin', '/usr/local/opt/curl/bin', ...shared, '/usr/bin']
  }
  if (language === 'php') {
    return [...shared, `${home}/.phpenv/shims`, `${home}/Library/Application Support/Herd/bin`]
  }
  const frameworks = '/Library/Frameworks/Python.framework/Versions/*/bin'
  return [...shared, `${home}/.pyenv/shims`, frameworks, '/usr/bin']
}

function linuxFolders({ language, home }: Machine): string[] {
  const shared = ['/usr/bin', '/usr/local/bin']
  return language === 'python' ? [...shared, `${home}/.pyenv/shims`, `${home}/.local/bin`] : shared
}

function windowsPythonFolders({ home, env }: Machine): string[] {
  const local = env['LOCALAPPDATA'] ?? win32.join(home, 'AppData', 'Local')
  return [
    win32.join(local, 'Programs', 'Python', 'Python3*'),
    win32.join(env['ProgramFiles'] ?? String.raw`C:\Program Files`, 'Python3*'),
    win32.join(local, 'Programs', 'Python', 'Launcher'),
    env['SystemRoot'] ?? WINDOWS
  ]
}

function windowsFolders(machine: Machine): string[] {
  const { language, home, env } = machine
  const managers = [
    win32.join(home, 'scoop', 'shims'),
    win32.join(env['ProgramData'] ?? String.raw`C:\ProgramData`, 'chocolatey', 'bin')
  ]
  if (language === 'curl') {
    return [win32.join(env['SystemRoot'] ?? WINDOWS, 'System32'), ...managers]
  }
  if (language === 'php') {
    return [
      String.raw`C:\php`,
      String.raw`C:\xampp\php`,
      String.raw`C:\laragon\bin\php\*`,
      ...managers
    ]
  }
  return [...windowsPythonFolders(machine), ...managers]
}

function fixedFolders(machine: Machine): string[] {
  if (machine.platform === 'darwin') return darwinFolders(machine)
  return machine.platform === 'win32' ? windowsFolders(machine) : linuxFolders(machine)
}

// PATH first, then the folders installers use. A relative PATH entry is left
// out: it would resolve against the folder the app was started from.
export function searchFolders(machine: Machine): string[] {
  const paths = machine.platform === 'win32' ? win32 : posix
  const onPath = (machine.env['PATH'] ?? machine.env['Path'] ?? '').split(paths.delimiter)
  return [...onPath, ...fixedFolders(machine)].filter((folder) => paths.isAbsolute(folder))
}
