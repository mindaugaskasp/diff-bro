import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { ProgramRunner } from '../Application/Ports/ProgramRunner'

const execFileAsync = promisify(execFile)

// execFile with a fixed argv: no shell, and no window flashing on Windows.
export const runProgram: ProgramRunner = async (command, args, options) => {
  await execFileAsync(command, [...args], {
    env: options.env,
    timeout: options.timeout,
    windowsHide: true
  })
}
