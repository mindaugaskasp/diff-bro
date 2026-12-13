import { readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { emit, openWindow } from './fakeWindow'
import {
  HOME,
  LOG_NAME,
  type Launch,
  type Shell,
  ask,
  askFrom,
  closeShell,
  installCrashHooks,
  launchShell,
  makeFolder,
  textAt,
  putProfileFile
} from './shellSubject'

afterEach(closeShell)

const STAMP = '[2026-12-13T12:00:00.000Z]'
const ENV = `  env: 9.9.9 linux ${process.arch}`
const POINTER = 'log-location.json'

const dayLog = (folder: string): string | null => textAt(join(folder, LOG_NAME))

async function logging(launch: Launch = {}): Promise<Shell> {
  const shell = await launchShell(launch)
  shell.logger.registerLoggerIpc()
  return shell
}

describe('an entry in the local log', () => {
  it('goes to the day’s file in Electron’s logs folder, made where missing', async () => {
    const shell = await launchShell()
    shell.logger.appendLog({ source: 'main', message: 'boom' })
    expect(dayLog(shell.logsFolder)).toBe(`${STAMP} [main] boom\n${ENV}\n`)
  })

  it('carries its level, context and stack', async () => {
    const shell = await launchShell()
    shell.logger.appendLog({
      source: 'quicklook',
      level: 'info',
      message: 'note',
      context: 'where',
      stack: 'Error\n  at here'
    })
    expect(dayLog(shell.logsFolder)).toBe(
      `${STAMP} [quicklook] [info] note\n  context: where\n${ENV}\n    Error\n      at here\n`
    )
  })

  it('follows the entries already there', async () => {
    const shell = await launchShell()
    shell.logger.appendLog({ source: 'main', message: 'first' })
    shell.logger.appendLog({ source: 'main', message: 'second' })
    expect(dayLog(shell.logsFolder)).toBe(
      `${STAMP} [main] first\n${ENV}\n${STAMP} [main] second\n${ENV}\n`
    )
  })

  it('has the home folder taken out on the way in', async () => {
    const shell = await launchShell()
    shell.logger.appendLog({ message: `failed at ${HOME}/work/a.js` })
    const written = dayLog(shell.logsFolder) ?? ''
    expect(written).not.toContain(HOME)
    expect(written).toContain('failed at ~/')
  })

  it('goes under the profile when Electron names no logs folder', async () => {
    const shell = await launchShell({ hasLogsFolder: false })
    shell.logger.appendLog({ message: 'boom' })
    expect(dayLog(join(shell.profile, 'logs'))).toContain('boom')
    expect(shell.logger.getLogDir()).toBe(join(shell.profile, 'logs'))
  })

  it('fails quietly when the log folder cannot be made', async () => {
    const shell = await launchShell()
    putProfileFile(shell, 'blocker', '')
    putProfileFile(shell, POINTER, JSON.stringify({ dir: join(shell.profile, 'blocker', 'x') }))
    expect(() => {
      shell.logger.appendLog({ message: 'boom' })
    }).not.toThrow()
  })
})

const OLD_ENTRY = `[2026-12-12T00:00:00.000Z] [old] ${'a'.repeat(1000)}\n`
const DAY_CAP = 512 * 1024

describe('the day’s file', () => {
  it('drops its oldest whole entries to stay under 512 KiB', async () => {
    const shell = await launchShell()
    makeFolder(shell.logsFolder)
    writeFileSync(join(shell.logsFolder, LOG_NAME), OLD_ENTRY.repeat(600))
    shell.logger.appendLog({ message: 'newest' })
    const written = dayLog(shell.logsFolder) ?? ''
    expect(written.length).toBeLessThanOrEqual(DAY_CAP)
    expect(written.length).toBeGreaterThan(DAY_CAP - OLD_ENTRY.length)
    expect(written.startsWith('[2026-12-12T00:00:00.000Z] [old] ')).toBe(true)
    expect(written.endsWith(`${STAMP} [app] newest\n${ENV}\n`)).toBe(true)
  })

  it('leaves the latest seven days’ logs and nothing else', async () => {
    const shell = await launchShell()
    makeFolder(shell.logsFolder)
    for (const day of ['01', '02', '03', '04', '05', '06', '07', '08']) {
      writeFileSync(join(shell.logsFolder, `diffbro-2026-12-${day}.log`), 'old\n')
    }
    writeFileSync(join(shell.logsFolder, 'notes.txt'), 'mine')
    shell.logger.appendLog({ message: 'boom' })
    expect(readdirSync(shell.logsFolder).toSorted()).toEqual([
      'diffbro-2026-12-03.log',
      'diffbro-2026-12-04.log',
      'diffbro-2026-12-05.log',
      'diffbro-2026-12-06.log',
      'diffbro-2026-12-07.log',
      'diffbro-2026-12-08.log',
      LOG_NAME,
      'notes.txt'
    ])
  })
})

describe('the log folder', () => {
  it('is the one the pointer in the profile names', async () => {
    const shell = await launchShell()
    const chosen = join(shell.profile, 'chosen')
    putProfileFile(shell, POINTER, JSON.stringify({ dir: chosen }))
    shell.logger.appendLog({ message: 'here' })
    expect(shell.logger.getLogDir()).toBe(chosen)
    expect(dayLog(chosen)).toContain('here')
  })

  it('is Electron’s logs folder when the pointer is missing, empty or unreadable', async () => {
    for (const pointer of [null, '{"dir":""}', '{"dir":5}', '{}', 'not json']) {
      const shell = await launchShell()
      if (pointer !== null) putProfileFile(shell, POINTER, pointer)
      expect(shell.logger.getLogDir()).toBe(shell.logsFolder)
    }
  })
})

describe('reading the day’s log', () => {
  it('is its path and contents', async () => {
    const shell = await logging()
    shell.logger.appendLog({ message: 'boom' })
    expect(await ask(shell, 'log:read')).toEqual({
      path: join(shell.logsFolder, LOG_NAME),
      content: `${STAMP} [app] boom\n${ENV}\n`
    })
  })

  it('is empty where there is no log yet', async () => {
    const shell = await logging()
    expect(shell.logger.readCurrentLog()).toEqual({
      path: join(shell.logsFolder, LOG_NAME),
      content: ''
    })
  })

  it('is the last 64 KiB of a bigger day', async () => {
    const shell = await logging()
    makeFolder(shell.logsFolder)
    const text = `head${'b'.repeat(70 * 1024)}tail`
    writeFileSync(join(shell.logsFolder, LOG_NAME), text)
    expect(shell.logger.readCurrentLog().content).toBe(text.slice(-64 * 1024))
  })

  it('is empty when the log cannot be read', async () => {
    const shell = await logging()
    makeFolder(join(shell.logsFolder, LOG_NAME))
    expect(shell.logger.readCurrentLog()).toEqual({
      path: join(shell.logsFolder, LOG_NAME),
      content: ''
    })
  })
})

describe('clearing the logs', () => {
  it('deletes the log files and nothing else', async () => {
    const shell = await logging()
    shell.logger.appendLog({ message: 'boom' })
    writeFileSync(join(shell.logsFolder, 'diffbro-2026-12-01.log'), 'old')
    writeFileSync(join(shell.logsFolder, 'notes.txt'), 'mine')
    expect(await ask(shell, 'log:clear')).toBe(true)
    expect(readdirSync(shell.logsFolder)).toEqual(['notes.txt'])
  })

  it('is done when there is no log folder, or it is not a folder', async () => {
    const shell = await logging()
    expect(await ask(shell, 'log:clear')).toBe(true)
    putProfileFile(shell, 'plain', 'x')
    putProfileFile(shell, POINTER, JSON.stringify({ dir: join(shell.profile, 'plain') }))
    expect(await ask(shell, 'log:clear')).toBe(true)
  })
})

describe('revealing the log', () => {
  it('shows the day’s file in its folder', async () => {
    const shell = await logging()
    shell.logger.appendLog({ message: 'boom' })
    await ask(shell, 'log:reveal')
    expect(shell.electron.stage.revealed).toEqual([`show ${join(shell.logsFolder, LOG_NAME)}`])
  })

  it('opens the folder when there is no log today', async () => {
    const shell = await logging()
    await ask(shell, 'log:reveal')
    expect(shell.electron.stage.revealed).toEqual([`open ${shell.logsFolder}`])
  })
})

describe('choosing the log folder', () => {
  it('asks in a folder dialog over the asking window', async () => {
    const shell = await logging()
    const asking = openWindow({})
    expect(await askFrom(asking.webContents, shell, 'log:chooseDir')).toEqual({ ok: false })
    expect(shell.electron.stage.folderDialogs).toEqual([
      {
        parent: asking,
        options: {
          title: 'Choose a folder for logs',
          properties: ['openDirectory', 'createDirectory']
        }
      }
    ])
  })

  it('changes nothing when no folder comes back', async () => {
    const shell = await logging()
    shell.electron.stage.folderPick = { canceled: false, filePaths: [] }
    expect(await ask(shell, 'log:chooseDir')).toEqual({ ok: false })
    expect(await ask(shell, 'log:getDir')).toEqual({ dir: shell.logsFolder, isDefault: true })
  })

  it('makes the folder picked and logs there from then on', async () => {
    const shell = await logging()
    const picked = join(shell.profile, 'picked', 'deep')
    shell.electron.stage.folderPick = { canceled: false, filePaths: [picked, 'second'] }
    expect(await ask(shell, 'log:chooseDir')).toEqual({ ok: true, dir: picked })
    expect(await ask(shell, 'log:getDir')).toEqual({ dir: picked, isDefault: false })
    expect(readdirSync(picked)).toEqual([])
    shell.logger.appendLog({ message: 'moved' })
    expect(dayLog(picked)).toContain('moved')
  })

  it('goes back to Electron’s logs folder on reset', async () => {
    const shell = await logging()
    putProfileFile(shell, POINTER, JSON.stringify({ dir: join(shell.profile, 'elsewhere') }))
    expect(await ask(shell, 'log:resetDir')).toEqual({ ok: true, dir: shell.logsFolder })
    expect(textAt(join(shell.profile, POINTER))).toBeNull()
    expect(await ask(shell, 'log:resetDir')).toEqual({ ok: true, dir: shell.logsFolder })
  })

  it('resets quietly when the pointer cannot be removed', async () => {
    const shell = await logging()
    makeFolder(join(shell.profile, POINTER))
    expect(await ask(shell, 'log:resetDir')).toEqual({ ok: true, dir: shell.logsFolder })
  })
})

describe('an error from a page', () => {
  it('is logged under the renderer with its message, stack and context only', async () => {
    const shell = await logging()
    const sent = { source: 'main', level: 'info', message: 'bad', stack: 'S', context: 'C' }
    expect(await ask(shell, 'log:error', sent)).toBe(true)
    expect(dayLog(shell.logsFolder)).toBe(`${STAMP} [renderer] bad\n  context: C\n${ENV}\n    S\n`)
  })

  it('is logged even when the page sends nothing', async () => {
    const shell = await logging()
    expect(await ask(shell, 'log:error')).toBe(true)
    expect(dayLog(shell.logsFolder)).toBe(`${STAMP} [renderer] \n${ENV}\n`)
  })
})

function withStack(message: string): Error {
  const error = new Error(message)
  error.stack = `Error: ${message}\n  at there`
  return error
}

describe('a crash in main', () => {
  it('logs an uncaught exception, whatever was thrown', async () => {
    const shell = await launchShell()
    const { installed } = installCrashHooks(shell)
    const uncaught = installed.get('uncaughtException')
    uncaught?.(withStack('kaboom'))
    uncaught?.('plain')
    uncaught?.(null)
    expect(dayLog(shell.logsFolder)).toBe(
      [
        `${STAMP} [main] kaboom\n${ENV}\n    Error: kaboom\n      at there\n`,
        `${STAMP} [main] plain\n${ENV}\n`,
        `${STAMP} [main] null\n${ENV}\n`
      ].join('')
    )
  })

  it('logs an unhandled rejection, whatever it was rejected with', async () => {
    const shell = await launchShell()
    const { installed } = installCrashHooks(shell)
    const unhandled = installed.get('unhandledRejection')
    unhandled?.(withStack('nope'))
    unhandled?.('why')
    unhandled?.(undefined)
    expect(dayLog(shell.logsFolder)).toBe(
      [
        `${STAMP} [main] Unhandled rejection: nope\n${ENV}\n    Error: nope\n      at there\n`,
        `${STAMP} [main] Unhandled rejection: why\n${ENV}\n`,
        `${STAMP} [main] Unhandled rejection: undefined\n${ENV}\n`
      ].join('')
    )
  })

  it('hooks only those two events on the process', async () => {
    const shell = await launchShell()
    expect([...installCrashHooks(shell).installed.keys()]).toEqual([
      'uncaughtException',
      'unhandledRejection'
    ])
  })
})

describe('a process that goes away', () => {
  it('logs a renderer that is gone, with why and its exit code', async () => {
    const shell = await launchShell()
    installCrashHooks(shell)
    emit(shell.electron.app, 'render-process-gone', {}, {}, { reason: 'crashed', exitCode: 3 })
    expect(dayLog(shell.logsFolder)).toBe(
      `${STAMP} [renderer-process] Renderer gone: crashed (exit 3)\n  context: render-process-gone\n${ENV}\n`
    )
  })

  it('logs a child process that is gone, with its type and why', async () => {
    const shell = await launchShell()
    installCrashHooks(shell)
    emit(shell.electron.app, 'child-process-gone', {}, { type: 'GPU', reason: 'killed' })
    expect(dayLog(shell.logsFolder)).toBe(
      `${STAMP} [child-process] GPU gone: killed\n  context: child-process-gone\n${ENV}\n`
    )
  })
})
