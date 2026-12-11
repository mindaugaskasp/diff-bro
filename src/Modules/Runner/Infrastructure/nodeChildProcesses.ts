import { execFile, spawn } from 'node:child_process'
import type { ChildProcesses } from './ChildProcesses'

export const NODE_CHILD_PROCESSES: ChildProcesses = {
  spawn: (exe, args, options) => spawn(exe, args, { ...options, env: { ...options.env } }),
  execFile: (...[exe, args, options, answered]) =>
    execFile(exe, args, { ...options, env: { ...options.env } }, answered)
}
