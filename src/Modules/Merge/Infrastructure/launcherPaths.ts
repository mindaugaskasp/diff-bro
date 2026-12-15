import { posix, win32 } from 'node:path'

export interface Machine {
  readonly home: string
  readonly platform: string
  // Windows' local application folder, when the environment names one.
  readonly localFolder?: string | undefined
}

// Where the two launchers live: beside the terminal command, so removing
// either leaves the other alone. Joined with the target platform's separator,
// never the host's.
export function launcherPaths({ home, platform, localFolder }: Machine): {
  diffLauncher: string
  mergeLauncher: string
} {
  const local = localFolder ?? win32.join(home, 'AppData', 'Local')
  const diffLauncher =
    platform === 'win32'
      ? win32.join(local, 'DiffBro', 'bin', 'diffbro-git')
      : posix.join(home, '.local', 'bin', 'diffbro-git')
  return { diffLauncher, mergeLauncher: `${diffLauncher}-merge` }
}
