import { execFile } from 'node:child_process'
import type { GitConfig } from '../Application/Ports/GitConfig'
import { hostGitProgram } from './hostGitProgram'

// git outside any repository, with the vector the module built.
export const gitConfig: GitConfig = (vector) =>
  new Promise((resolve) => {
    const program = hostGitProgram()
    if (program === null) {
      resolve({ isDone: false, output: '' })
      return
    }
    execFile(program, [...vector], { windowsHide: true }, (fault, stdout) => {
      resolve({ isDone: fault === null, output: stdout.trim() })
    })
  })
