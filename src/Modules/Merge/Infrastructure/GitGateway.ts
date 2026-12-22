import { type ExecFileOptions, execFile } from 'node:child_process'
import type { Git } from '../Application/Ports/Git'
import { gitEnvironment } from '../Domain/Git/gitEnvironment'
import { hostGitProgram } from './hostGitProgram'
import type { Ran } from '../Application/Ports/Ran'

const MAX_OUTPUT_BYTES = 64 * 1024 * 1024
const NO_GIT = 'git was not found on PATH'

function invocation(folder: string): ExecFileOptions {
  const env = gitEnvironment(process.env)
  return { cwd: folder, windowsHide: true, maxBuffer: MAX_OUTPUT_BYTES, env }
}

// git through execFile: a fixed vector, no shell, in a folder main chose.
export class GitGateway implements Git {
  public run(vector: readonly string[], folder: string): Promise<Ran> {
    const program = hostGitProgram()
    if (program === null) return Promise.resolve({ isDone: false, output: '', complaint: NO_GIT })
    const options = { ...invocation(folder), encoding: 'utf8' as const }
    return new Promise((resolve) => {
      execFile(program, [...vector], options, (fault, stdout, stderr) => {
        const complaint = fault ? (stderr || fault.message).trim() : ''
        resolve({ isDone: fault === null, output: stdout, complaint })
      })
    })
  }

  public runBytes(
    vector: readonly string[],
    folder: string
  ): Promise<{ isDone: boolean; bytes: Uint8Array }> {
    const program = hostGitProgram()
    if (program === null) return Promise.resolve({ isDone: false, bytes: new Uint8Array(0) })
    const options = { ...invocation(folder), encoding: 'buffer' as const }
    return new Promise((resolve) => {
      execFile(program, [...vector], options, (fault, stdout) => {
        resolve({ isDone: fault === null, bytes: fault === null ? stdout : new Uint8Array(0) })
      })
    })
  }
}
