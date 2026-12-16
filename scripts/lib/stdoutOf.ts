import { execFileSync } from 'node:child_process'

const MAX_BUFFER = 256 * 1024 * 1024
// The tool may load a root `.ts` config, and the root package.json is not `"type": "module"`.
const NODE_FLAGS = ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON']

export const failureStdout = (failure: unknown): unknown =>
  typeof failure === 'object' && failure !== null ? Reflect.get(failure, 'stdout') : undefined

// The tool exits non-zero when it finds anything, and the report is still on stdout.
export function stdoutOf(script: string, args: readonly string[], cwd: string): string {
  try {
    return execFileSync(process.execPath, [...NODE_FLAGS, script, ...args], {
      cwd,
      maxBuffer: MAX_BUFFER
    }).toString()
  } catch (failure) {
    const stdout = failureStdout(failure)
    if (stdout instanceof Buffer && stdout.length > 0) return stdout.toString()
    throw failure
  }
}
