import { homedir } from 'node:os'
import { childEnvironment } from '../Domain/Invocation/childEnvironment'

// Python puts its working directory first on its module path; the folder the
// app was started from must not be able to plant a module.
export function childPlacement(): { env: Record<string, string | undefined>; cwd: string } {
  return { env: childEnvironment(process.env), cwd: homedir() }
}
