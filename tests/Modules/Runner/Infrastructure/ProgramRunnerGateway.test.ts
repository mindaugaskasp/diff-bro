import { EventEmitter } from 'node:events'
import { describe, expect, it } from 'vitest'
import type { Exit } from '../../../../src/Modules/Runner/Application/Ports/ProgramRunner'
import { ProgramRunnerGateway } from '../../../../src/Modules/Runner/Infrastructure/ProgramRunnerGateway'

const quiet = { exe: '/bin/x', args: [], stdin: '', onOutput: (): void => undefined }

describe('ProgramRunnerGateway', () => {
  // A program that cannot start has no streams, only the error.
  it('reports a child with no streams as one that could not start', () => {
    const child = new EventEmitter()
    const exits: Exit[] = []
    const runner = new ProgramRunnerGateway({
      spawn: (): EventEmitter => child,
      execFile: (): void => undefined,
      platform: 'linux'
    })
    runner.start({ ...quiet, onExit: (exit) => exits.push(exit) })
    child.emit('error', new Error('ENOENT'))
    child.emit('close', -2, null)
    expect(exits).toMatchObject([{ reason: 'spawn-error', code: null, signal: null }])
  })

  it('answers both streams of a version check as one text, and a failure as none', async () => {
    const answers: [Error | null, string, string][] = [
      [null, 'out', 'err'],
      [new Error('exit 1'), 'out', 'err']
    ]
    const runner = new ProgramRunnerGateway({
      spawn: (): EventEmitter => new EventEmitter(),
      execFile: (...[, , , answered]): void => {
        const [error, stdout, stderr] = answers.shift() ?? [null, '', '']
        answered(error, stdout, stderr)
      },
      platform: 'linux'
    })
    expect(await runner.versionOutput('/bin/x')).toBe('out\nerr')
    expect(await runner.versionOutput('/bin/x')).toBeNull()
  })
})
