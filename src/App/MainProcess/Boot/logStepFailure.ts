import { appendLog } from '../ErrorLog/appendLog'
import { fieldOf } from '../Legacy/fieldOf'

export function logStepFailure(name: string, fault: unknown): void {
  const stack = fieldOf(fault, 'stack')
  appendLog({
    source: 'main',
    message: `Startup step ${name} failed: ${String(fieldOf(fault, 'message') ?? fault)}`,
    stack: typeof stack === 'string' ? stack : undefined
  })
}
