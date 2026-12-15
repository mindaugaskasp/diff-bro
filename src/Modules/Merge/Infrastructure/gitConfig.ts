import { execFile } from 'node:child_process'
import type { GitConfig } from '../Application/Ports/GitConfig'

// git outside any repository, with the vector the module built.
export const gitConfig: GitConfig = (vector) =>
  new Promise((resolve) => {
    execFile('git', [...vector], { windowsHide: true }, (fault, stdout) => {
      resolve({ isDone: fault === null, output: stdout.trim() })
    })
  })
