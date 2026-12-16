import { posix, win32 } from 'node:path'

interface GitSearch {
  readonly platform: string
  readonly env: Readonly<Record<string, string | undefined>>
  readonly isFile: (path: string) => boolean
}

// Windows looks for a bare program name in the child's working directory before
// PATH, and git runs in a repository someone else wrote; so git is named by an
// absolute path found on PATH alone, skipping a relative entry for the same reason.
export function gitProgram({ platform, env, isFile }: GitSearch): string | null {
  const paths = platform === 'win32' ? win32 : posix
  const name = platform === 'win32' ? 'git.exe' : 'git'
  const folders = (env['PATH'] ?? env['Path'] ?? '').split(paths.delimiter)
  const candidates = folders
    .filter((folder) => paths.isAbsolute(folder))
    .map((folder) => paths.join(folder, name))
  return candidates.find(isFile) ?? null
}
