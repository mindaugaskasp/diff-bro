import { existsSync, statSync } from 'node:fs'
import { gitProgram } from './gitProgram'

const isRegularFile = (path: string): boolean => existsSync(path) && statSync(path).isFile()

// This machine's git, by absolute path, or null when PATH holds none.
export function hostGitProgram(): string | null {
  return gitProgram({ platform: process.platform, env: process.env, isFile: isRegularFile })
}
