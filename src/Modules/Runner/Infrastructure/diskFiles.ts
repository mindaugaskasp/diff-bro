import { accessSync, constants, readdirSync, realpathSync, statSync } from 'node:fs'
import type { Files } from './Files'

function orElse<TFound>(look: () => TFound, otherwise: TFound): TFound {
  try {
    return look()
  } catch {
    return otherwise
  }
}

function isExecutableFile(path: string): boolean {
  accessSync(path, constants.X_OK)
  return statSync(path).isFile()
}

export const DISK_FILES: Files = {
  names: (directory) => orElse(() => readdirSync(directory), []),
  isProgram: (path) => orElse(() => isExecutableFile(path), false),
  realPath: (path) => orElse(() => realpathSync(path), path)
}
