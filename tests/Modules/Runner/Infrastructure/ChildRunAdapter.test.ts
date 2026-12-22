import { EventEmitter } from 'node:events'
import { describe, expect, it } from 'vitest'
import { ChildRunAdapter } from '../../../../src/Modules/Runner/Infrastructure/ChildRunAdapter'
import type { Chunk } from '../../../../src/Modules/Runner/Application/Ports/Chunk'
import type { Exit } from '../../../../src/Modules/Runner/Application/Ports/Exit'

type Pipe = EventEmitter & { setEncoding: () => void }

const pipe = (): Pipe => Object.assign(new EventEmitter(), { setEncoding: (): void => undefined })

interface FakeChild extends EventEmitter {
  readonly pid: number
  readonly kill: () => void
  readonly stdin: { on: () => void; end: (text: string) => number }
  readonly stdout: Pipe
  readonly stderr: Pipe
  readonly fed: string[]
}

function fakeChild(): FakeChild {
  const fed: string[] = []
  return Object.assign(new EventEmitter(), {
    pid: 2_147_483_646,
    kill: (): void => undefined,
    stdin: { on: (): void => undefined, end: (text: string): number => fed.push(text) },
    stdout: pipe(),
    stderr: pipe(),
    fed
  })
}

describe('ChildRunAdapter', () => {
  it('feeds the code, passes output on by stream, and kills nothing once it has reported', () => {
    const child = fakeChild()
    const chunks: Chunk[] = []
    const exits: Exit[] = []
    const kills: boolean[] = []
    const run = new ChildRunAdapter(
      child,
      {
        exe: '/bin/x',
        args: [],
        stdin: 'code',
        timeoutMs: 0,
        onOutput: (chunk): number => chunks.push(chunk),
        onExit: (exit): number => exits.push(exit)
      },
      (hasExited): number => kills.push(hasExited)
    )
    child.stdout.emit('data', 'one')
    child.stderr.emit('data', 'two')
    child.emit('close', 0, null)
    run.stop()
    expect(child.fed).toEqual(['code'])
    expect(chunks).toEqual([
      { stream: 'out', text: 'one' },
      { stream: 'err', text: 'two' }
    ])
    expect(exits).toMatchObject([{ reason: 'exit', code: 0 }])
    expect(kills).toEqual([])
  })

  it('tells the kill whether the program had already exited', () => {
    const child = fakeChild()
    const kills: boolean[] = []
    const run = new ChildRunAdapter(
      child,
      {
        exe: '/bin/x',
        args: [],
        stdin: '',
        timeoutMs: 0,
        onOutput: (): void => undefined,
        onExit: (): void => undefined
      },
      (hasExited): number => kills.push(hasExited)
    )
    child.emit('exit', 0, null)
    run.stop()
    child.emit('close', 0, null)
    expect(kills).toEqual([true])
  })
})
