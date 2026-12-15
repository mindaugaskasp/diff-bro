import { appendLog } from '../ErrorLog/appendLog'

// The terminal command's trail in the error log, at info level.
export function logCli(message: string, context?: Readonly<Record<string, unknown>>): void {
  appendLog({ source: 'cli', level: 'info', message, context })
}
