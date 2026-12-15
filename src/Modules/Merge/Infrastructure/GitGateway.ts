import { type ExecFileOptions, execFile } from 'node:child_process'
import type { Git, Ran } from '../Application/Ports/Git'
import { gitEnvironment } from '../Domain/Git/gitEnvironment'

const MAX_OUTPUT_BYTES = 64 * 1024 * 1024

function invocation(folder: string): ExecFileOptions {
  const env = gitEnvironment(process.env)
  return { cwd: folder, windowsHide: true, maxBuffer: MAX_OUTPUT_BYTES, env }
}

// git through execFile: a fixed vector, no shell, in a folder main chose.
export class GitGateway implements Git {
  public run(vector: readonly string[], folder: string): Promise<Ran> {
    const options = { ...invocation(folder), encoding: 'utf8' as const }
    return new Promise((resolve) => {
      execFile('git', [...vector], options, (fault, stdout, stderr) => {
        const complaint = fault ? (stderr || fault.message).trim() : ''
        resolve({ isDone: fault === null, output: stdout, complaint })
      })
    })
  }

  public runBytes(
    vector: readonly string[],
    folder: string
  ): Promise<{ isDone: boolean; bytes: Uint8Array }> {
    const options = { ...invocation(folder), encoding: 'buffer' as const }
    return new Promise((resolve) => {
      execFile('git', [...vector], options, (fault, stdout) => {
        resolve({ isDone: fault === null, bytes: fault === null ? stdout : new Uint8Array(0) })
      })
    })
  }
}
