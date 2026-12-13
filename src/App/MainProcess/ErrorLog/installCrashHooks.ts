import { app } from 'electron'
import { appendLog } from './appendLog'
import { fieldOf } from '../Legacy/fieldOf'

const messageOf = (fault: unknown): string => String(fieldOf(fault, 'message') ?? fault)

const stackOf = (fault: unknown): string | undefined => {
  const stack = fieldOf(fault, 'stack')
  return typeof stack === 'string' ? stack : undefined
}

function hookCrashes(): void {
  process.on('uncaughtException', (fault: unknown) => {
    appendLog({ source: 'main', message: messageOf(fault), stack: stackOf(fault) })
  })
  process.on('unhandledRejection', (reason: unknown) => {
    const message = `Unhandled rejection: ${messageOf(reason)}`
    appendLog({ source: 'main', message, stack: stackOf(reason) })
  })
}

// Main's own failures and the processes it loses; a page's arrive by channel.
export function installCrashHooks(): void {
  hookCrashes()
  app.on('render-process-gone', (...[, , details]) => {
    const message = `Renderer gone: ${details.reason} (exit ${String(details.exitCode)})`
    appendLog({ source: 'renderer-process', message, context: 'render-process-gone' })
  })
  app.on('child-process-gone', (...[, details]) => {
    const message = `${details.type} gone: ${details.reason}`
    appendLog({ source: 'child-process', message, context: 'child-process-gone' })
  })
}
