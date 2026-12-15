import { EventEmitter } from 'node:events'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  type Chunk,
  type Exit,
  type RunControl,
  type RunOptions,
  childEnvironment,
  invocationFor,
  isRunnable,
  outputBatch,
  runsOver,
  startRun,
  versionIn,
  versionOf,
  withoutAnsi
} from './subject'

const ESC = String.fromCodePoint(27)
const BELL = String.fromCodePoint(7)
const posixOnly = it.skipIf(process.platform === 'win32')
const FAKE_PID = 2_147_483_646

// Real children: stdin, signals and process trees are what a stand-in would
// hide. Node is the interpreter, reading its program from stdin as php and
// python do.
const NODE = { exe: process.execPath, language: 'python', args: ['-'] }

interface Finished {
  readonly chunks: Chunk[]
  readonly exit: Exit
}

function run(
  code: string,
  options: Partial<RunOptions> & { stopAfterMs?: number } = {}
): Promise<Finished> {
  const chunks: Chunk[] = []
  return new Promise((resolve) => {
    const control = startRun({
      ...NODE,
      code,
      onOutput: (chunk) => chunks.push(chunk),
      onExit: (exit) => {
        resolve({ chunks, exit })
      },
      ...options
    })
    if (options.stopAfterMs !== undefined) setTimeout(control.stop, options.stopAfterMs)
  })
}

const textOf = (chunks: readonly Chunk[], stream: string): string =>
  chunks
    .filter((chunk) => chunk.stream === stream)
    .map((chunk) => chunk.text)
    .join('')

interface FakeChild extends EventEmitter {
  readonly pid: number
  readonly kill: ReturnType<typeof vi.fn>
  readonly stdin: { on: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn> }
}

const pipe = (): EventEmitter => Object.assign(new EventEmitter(), { setEncoding: vi.fn() })

function fakeChild(): FakeChild {
  return Object.assign(new EventEmitter(), {
    // No process has this id, so a kill that reaches the real machine finds nothing.
    pid: FAKE_PID,
    kill: vi.fn(),
    stdin: { on: vi.fn(), end: vi.fn() },
    stdout: pipe(),
    stderr: pipe()
  })
}

interface Spawned {
  readonly child: FakeChild
  readonly killer: EventEmitter
  readonly calls: unknown[][]
  readonly control: RunControl
  readonly exits: Exit[]
}

function startFake(platform: string, changes: Partial<RunOptions> = {}): Spawned {
  const child = fakeChild()
  const killer = new EventEmitter()
  const calls: unknown[][] = []
  const exits: Exit[] = []
  const spawn = (...given: unknown[]): unknown => {
    calls.push(given)
    return String(given[0]).endsWith('taskkill.exe') ? killer : child
  }
  const control = startRun({
    ...NODE,
    code: '',
    onOutput: () => undefined,
    onExit: (exit) => exits.push(exit),
    spawn,
    platform,
    ...changes
  })
  return { child, killer, calls, control, exits }
}

function optionsOf(call: unknown[] | undefined): Record<string, unknown> {
  const options = call?.[2]
  return typeof options === 'object' && options !== null ? { ...options } : {}
}

// A killed orphan can sit as a zombie until PID 1 reaps it, and a zombie still
// answers a signal.
function isRunning(pid: number): boolean {
  try {
    return !/^\d+ \(.*\) Z/.test(readFileSync(`/proc/${String(pid)}/stat`, 'utf8'))
  } catch {
    try {
      process.kill(pid, 0)
      return true
    } catch {
      return false
    }
  }
}

async function isGoneSoon(pid: number): Promise<boolean> {
  const deadline = Date.now() + 2000
  while (isRunning(pid) && Date.now() < deadline) {
    await new Promise((resolve) => {
      setTimeout(resolve, 20)
    })
  }
  return !isRunning(pid)
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('how a program is started', () => {
  it('never asks for a shell, hides the console window, and pipes all three streams', () => {
    const { calls, child } = startFake('linux', { language: 'php', code: 'x', args: undefined })
    expect(calls[0]?.slice(0, 2)).toEqual([process.execPath, []])
    const options = optionsOf(calls[0])
    expect(options['shell']).toBeFalsy()
    expect(options['windowsHide']).toBe(true)
    expect(options['stdio']).toEqual(['pipe', 'pipe', 'pipe'])
    expect(options['detached']).toBe(true)
    expect(child.stdin.end).toHaveBeenCalledWith('<?php\nx')
  })

  // Python puts its working directory first on its module path; the folder the
  // app was started from must not be able to plant a module.
  it('runs in the home folder, without the variables Electron runs under', () => {
    vi.stubEnv('ELECTRON_RUN_AS_NODE', '1')
    vi.stubEnv('KEPT_FOR_THE_SCRIPT', 'yes')
    const { calls } = startFake('linux')
    const options = optionsOf(calls[0])
    expect(options['cwd']).toBe(homedir())
    expect(options['env']).toMatchObject({ KEPT_FOR_THE_SCRIPT: 'yes' })
    expect(options['env']).not.toHaveProperty('ELECTRON_RUN_AS_NODE')
    expect(
      childEnvironment({ ELECTRON_RUN_AS_NODE: '1', ELECTRON_NO_ASAR: '1', PATH: '/bin' })
    ).toEqual({
      PATH: '/bin'
    })
  })

  it('has a fixed argv per language, and the code goes in over stdin', () => {
    expect(invocationFor('python', 'print(1)')).toEqual({ args: ['-u', '-'], stdin: 'print(1)' })
    expect(invocationFor('php', 'echo 1;')).toEqual({ args: [], stdin: '<?php\necho 1;' })
  })

  // Without an opening tag, php echoes its input instead of running it.
  it('gives php an opening tag only when the snippet has none', () => {
    expect(invocationFor('php', '<?php echo 1;')).toMatchObject({ stdin: '<?php echo 1;' })
    expect(invocationFor('php', '  \n<?= 1 ?>')).toMatchObject({ stdin: '  \n<?= 1 ?>' })
    expect(invocationFor('python', '<?')).toMatchObject({ stdin: '<?' })
  })

  it('knows only the languages it can run', () => {
    for (const language of ['php', 'python', 'curl']) expect(isRunnable(language)).toBe(true)
    for (const language of ['shell', 'constructor', 'toString', '', undefined, null, 7]) {
      expect(isRunnable(language)).toBe(false)
    }
  })
})

describe('a run', () => {
  it('reports a program that cannot start, once', async () => {
    const exits: Exit[] = []
    await new Promise((resolve) => {
      startRun({
        ...NODE,
        exe: '/no/such/interpreter',
        code: '',
        onOutput: () => undefined,
        onExit: (exit) => {
          exits.push(exit)
          setTimeout(resolve, 50)
        }
      })
    })
    expect(exits).toHaveLength(1)
    expect(exits[0]).toMatchObject({ reason: 'spawn-error', code: null, signal: null })
  })

  it('pipes the code over stdin, streams stdout, and reports the exit and how long it took', async () => {
    const { chunks, exit } = await run('console.log("hello"); console.log("world")')
    expect(textOf(chunks, 'out')).toBe('hello\nworld\n')
    expect(exit).toMatchObject({ reason: 'exit', code: 0, signal: null })
    expect(exit.ms).toBeGreaterThanOrEqual(0)
  })

  it('keeps stderr apart, and reports a failing exit code', async () => {
    const { chunks, exit } = await run('console.log("a"); console.error("b"); process.exit(3)')
    expect(textOf(chunks, 'out')).toBe('a\n')
    expect(textOf(chunks, 'err')).toBe('b\n')
    expect(exit).toMatchObject({ reason: 'exit', code: 3 })
  })

  it('survives a script that exits without reading its stdin', async () => {
    const { exit } = await run('x'.repeat(200_000), { args: ['-e', 'process.exit(0)'] })
    expect(exit).toMatchObject({ reason: 'exit', code: 0 })
  })

  it('stops on request, and a second request changes nothing', async () => {
    const exits: Exit[] = []
    await new Promise((resolve) => {
      const control = startRun({
        ...NODE,
        code: 'setInterval(() => {}, 1000)',
        onOutput: () => undefined,
        onExit: (exit) => {
          exits.push(exit)
          setTimeout(resolve, 50)
        }
      })
      setTimeout(() => {
        control.stop()
        control.stop()
      }, 150)
    })
    expect(exits.map((exit) => exit.reason)).toEqual(['stopped'])
  })

  it('stops when it outlives its time limit, and has none when the limit is zero', async () => {
    const timed = await run('setInterval(() => {}, 1000)', { limits: { timeoutMs: 150 } })
    expect(timed.exit.reason).toBe('timeout')
    const free = await run('setTimeout(() => console.log("late"), 300)', {
      limits: { timeoutMs: 0 }
    })
    expect(free.exit.reason).toBe('exit')
    expect(textOf(free.chunks, 'out')).toBe('late\n')
  })

  posixOnly('takes the whole process tree with it', async () => {
    const parent = `
      const { spawn } = require('node:child_process')
      const kid = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })
      console.log(kid.pid)
      setInterval(() => {}, 1000)`
    const { chunks } = await run(parent, { limits: { timeoutMs: 400 } })
    const pid = Number(textOf(chunks, 'out'))
    expect(pid).toBeGreaterThan(0)
    expect(await isGoneSoon(pid)).toBe(true)
  })
})

describe('the limits on a run', () => {
  it('arm no timer at all for no time limit, however long it goes on', () => {
    vi.useFakeTimers()
    const { child, exits } = startFake('linux', { limits: { timeoutMs: 0 } })
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(24 * 60 * 60 * 1000)
    expect(exits).toEqual([])
    child.emit('close', 0, null)
    expect(exits).toMatchObject([{ reason: 'exit', code: 0 }])
  })

  it('stop it after two minutes when none is given', () => {
    vi.useFakeTimers()
    const { child, exits } = startFake('win32')
    vi.advanceTimersByTime(119_999)
    expect(exits).toEqual([])
    vi.advanceTimersByTime(1)
    child.emit('close', null, 'SIGKILL')
    expect(exits).toMatchObject([{ reason: 'timeout', code: null, signal: 'SIGKILL' }])
  })

  // A grandchild can hold the pipes open past a kill, and the close never comes.
  it('report the exit a second after the kill when the close never comes', () => {
    vi.useFakeTimers()
    const { control, exits, child } = startFake('linux')
    control.stop()
    vi.advanceTimersByTime(999)
    expect(exits).toEqual([])
    vi.advanceTimersByTime(1)
    expect(exits).toMatchObject([{ reason: 'stopped', code: null, signal: null }])
    child.emit('close', 0, null)
    expect(exits).toHaveLength(1)
  })

  // A byte cut through UTF-8 shows as U+FFFD.
  it('cut flooding output at a whole character, and stop the run', async () => {
    const cut = await run('process.stdout.write("é".repeat(10))', { limits: { maxOutputBytes: 5 } })
    expect(textOf(cut.chunks, 'out')).toBe('éé')
    const flood = await run('setInterval(() => console.log("x".repeat(1000)), 1)', {
      limits: { maxOutputBytes: 2000 }
    })
    expect(flood.exit.reason).toBe('output-limit')
    expect(textOf(flood.chunks, 'out')).toHaveLength(2000)
  })

  it('count both streams against the one limit', async () => {
    const { chunks, exit } = await run(
      'process.stdout.write("aaaa"); setTimeout(() => process.stderr.write("bbbb"), 100); setInterval(() => {}, 1000)',
      { limits: { maxOutputBytes: 6 } }
    )
    expect(textOf(chunks, 'out')).toBe('aaaa')
    expect(textOf(chunks, 'err')).toBe('bb')
    expect(exit.reason).toBe('output-limit')
  })
})

describe('killing a run on Windows', () => {
  // By absolute path: a bare name is searched for in the working directory first.
  it('uses the system taskkill on the whole tree, never one found on PATH', () => {
    const { calls, control } = startFake('win32')
    expect(optionsOf(calls[0])['detached']).toBe(false)
    control.stop()
    const [exe, args] = calls.at(-1) ?? []
    expect(String(exe)).toMatch(/[\\/]System32[\\/]taskkill\.exe$/i)
    expect(String(exe)).toMatch(/^([A-Za-z]:)?[\\/]/)
    expect(args).toEqual(['/pid', String(FAKE_PID), '/T', '/F'])
    expect(optionsOf(calls.at(-1))['windowsHide']).toBe(true)
  })

  it('survives taskkill failing to start, and sends none once the process has exited', () => {
    const failing = startFake('win32')
    failing.control.stop()
    expect(() => failing.killer.emit('error', new Error('ENOENT'))).not.toThrow()
    const exited = startFake('win32')
    exited.child.emit('exit', 0, null)
    exited.control.stop()
    expect(exited.calls).toHaveLength(1)
  })
})

describe('what a run prints', () => {
  // The built-in stripper leaves a window title with spaces half stripped.
  it('loses colour, cursor and window-title sequences, and nothing else', () => {
    expect(withoutAnsi(`${ESC}[1;31mbold${ESC}[0m plain ${ESC}[2K`)).toBe('bold plain ')
    expect(withoutAnsi(`${ESC}]0;my title${BELL}after`)).toBe('after')
    expect(withoutAnsi(`${ESC}]0;my title${ESC}\\after`)).toBe('after')
    expect(withoutAnsi(`${ESC}[?25lhidden${ESC}[?25h`)).toBe('hidden')
    expect(withoutAnsi('50% [ok] ]0;x')).toBe('50% [ok] ]0;x')
  })

  it('is stripped on its way out of a real run', async () => {
    const { chunks } = await run(String.raw`console.log("\u001b[31mred\u001b[0m")`)
    expect(textOf(chunks, 'out')).toBe('red\n')
  })
})

describe('asking a program what it is', () => {
  type Answer = (error: Error | null, stdout: string, stderr: string) => void
  interface Said {
    readonly error?: Error
    readonly stdout?: string
    readonly stderr?: string
  }
  const answering =
    (calls: unknown[][], said: Said) =>
    (...[exe, args, options, answer]: [string, string[], object, Answer]): void => {
      calls.push([exe, args, options])
      answer(said.error ?? null, said.stdout ?? '', said.stderr ?? '')
    }

  it('reads the version only of the language asked about', () => {
    expect(versionIn('php', 'PHP 8.3.6 (cli) (built: Apr 10 2024)')).toBe('8.3.6')
    expect(versionIn('python', 'Python 3.12.1')).toBe('3.12.1')
    expect(versionIn('curl', 'curl 8.7.1 (x86_64-apple-darwin24.0) libcurl/8.7.1')).toBe('8.7.1')
    expect(versionIn('python', 'warning: x\nPython 3.9.6')).toBe('3.9.6')
    for (const [language, output] of [
      ['php', 'Python 3.12.1'],
      ['python', 'PHP 8.3.6'],
      ['python', ''],
      ['python', 'Python 3'],
      ['curl', 'not curl 8.7.1'],
      ['shell', 'GNU bash, version 5.2.15'],
      ['constructor', 'x']
    ] as const) {
      expect(versionIn(language, output)).toBeNull()
    }
  })

  it('runs it with --version alone, no shell, a time limit, and what a run gets', async () => {
    vi.stubEnv('ELECTRON_RUN_AS_NODE', '1')
    const calls: unknown[][] = []
    const execFile = answering(calls, { stdout: 'PHP 8.3.6 (cli)' })
    expect(await versionOf({ exe: '/bin/php', language: 'php', execFile })).toBe('8.3.6')
    expect(calls[0]?.slice(0, 2)).toEqual(['/bin/php', ['--version']])
    const options = optionsOf(calls[0])
    expect(options['shell']).toBeFalsy()
    expect(options['timeout']).toBe(5000)
    expect(options['windowsHide']).toBe(true)
    expect(options['cwd']).toBe(homedir())
    expect(options['env']).not.toHaveProperty('ELECTRON_RUN_AS_NODE')
  })

  it('reads a version printed on stderr, and takes a failure as no version', async () => {
    const onStderr = answering([], { stderr: 'Python 2.7.18' })
    expect(await versionOf({ exe: 'py', language: 'python', execFile: onStderr })).toBe('2.7.18')
    // The Windows Store's python.exe stub exits non-zero.
    const failing = answering([], { error: new Error('exit 9009'), stdout: 'Python 3.12.1' })
    expect(await versionOf({ exe: 'py', language: 'python', execFile: failing })).toBeNull()
  })

  posixOnly('asks a real program', async () => {
    expect(await versionOf({ exe: '/no/such/program', language: 'python' })).toBeNull()
    expect(await versionOf({ exe: process.execPath, language: 'python' })).toBeNull()
  })
})

describe('the runs going', () => {
  interface Started {
    readonly options: RunOptions
    stops: number
  }

  function harness(): { started: Started[]; runs: ReturnType<typeof runsOver> } {
    const started: Started[] = []
    const runs = runsOver((options) => {
      const entry: Started = { options, stops: 0 }
      started.push(entry)
      return {
        stop: (): void => {
          entry.stops += 1
        }
      }
    })
    return { started, runs }
  }

  const quiet = { onOutput: (): void => undefined, onExit: (): void => undefined }
  const stopsOf = (started: readonly Started[]): number[] => started.map((entry) => entry.stops)

  it('each have their own id, which no caller can guess', () => {
    const { runs } = harness()
    const first = runs.begin({ key: 'a', ...quiet })
    expect(first).not.toBe(runs.begin({ key: 'b', ...quiet }))
    expect(first).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('are one per tab of a window: another in the same tab stops the one still going', () => {
    const { runs, started } = harness()
    runs.begin({ owner: 1, key: 'a', ...quiet })
    runs.begin({ owner: 1, key: 'b', ...quiet })
    runs.begin({ owner: 2, key: 'a', ...quiet })
    expect(stopsOf(started)).toEqual([0, 0, 0])
    runs.begin({ owner: 1, key: 'a', ...quiet })
    expect(stopsOf(started)).toEqual([1, 0, 0, 0])
  })

  it('stop only for the window that started them', () => {
    const { runs, started } = harness()
    const id = runs.begin({ owner: 1, key: 'a', ...quiet })
    runs.stopIfOwner(id, 2)
    runs.stopIfOwner('unknown', 1)
    runs.stop('unknown')
    expect(stopsOf(started)).toEqual([0])
    runs.stopIfOwner(id, 1)
    expect(stopsOf(started)).toEqual([1])
  })

  it('all stop for a window that went away, and none of another', () => {
    const { runs, started } = harness()
    runs.begin({ owner: 1, key: 'a', ...quiet })
    runs.begin({ owner: 1, key: 'b', ...quiet })
    runs.begin({ owner: 2, key: 'a', ...quiet })
    runs.stopOwnedBy(1)
    expect(stopsOf(started)).toEqual([1, 1, 0])
    runs.stopAll()
    expect(stopsOf(started)).toEqual([2, 2, 1])
  })

  it('are forgotten once finished, with the output still held sent before the exit', () => {
    const { runs, started } = harness()
    const seen: unknown[] = []
    const id = runs.begin({
      key: 'a',
      onOutput: (chunk) => seen.push(chunk.text),
      onExit: (exit) => seen.push(exit)
    })
    started[0]?.options.onOutput({ stream: 'out', text: 'last words' })
    expect(seen).toEqual([])
    started[0]?.options.onExit({ reason: 'exit' })
    expect(seen).toEqual(['last words', { reason: 'exit' }])
    runs.stop(id)
    runs.stopAll()
    expect(stopsOf(started)).toEqual([0])
  })
})

function batching(options: { intervalMs?: number; maxChars?: number } = {}): {
  sent: Chunk[]
  batch: ReturnType<typeof outputBatch>
} {
  vi.useFakeTimers()
  const sent: Chunk[] = []
  return { sent, batch: outputBatch({ send: (chunk) => sent.push(chunk), ...options }) }
}

describe('output on its way to the window', () => {
  // A tight print loop otherwise costs a message and a repaint per line.
  it('goes as one message per stream per fifty milliseconds', () => {
    const { sent, batch } = batching()
    for (let line = 0; line < 1000; line += 1) batch.add({ stream: 'out', text: '1\n' })
    vi.advanceTimersByTime(49)
    expect(sent).toEqual([])
    vi.advanceTimersByTime(1)
    expect(sent).toEqual([{ stream: 'out', text: '1\n'.repeat(1000) }])
    batch.add({ stream: 'out', text: 'again' })
    vi.advanceTimersByTime(50)
    expect(sent).toHaveLength(2)
  })

  it('keeps its order across streams', () => {
    const { sent, batch } = batching()
    for (const [stream, text] of [
      ['out', 'a'],
      ['err', 'b'],
      ['err', 'c'],
      ['out', 'd']
    ] as const) {
      batch.add({ stream, text })
    }
    batch.flush()
    expect(sent.map((chunk) => chunk.stream + chunk.text)).toEqual(['outa', 'errbc', 'outd'])
  })

  it('goes at once when enough is held, which is sixty-four thousand characters', () => {
    const small = batching({ maxChars: 4 })
    small.batch.add({ stream: 'out', text: 'abc' })
    expect(small.sent).toEqual([])
    small.batch.add({ stream: 'err', text: 'd' })
    expect(small.sent).toHaveLength(2)
    const usual = batching()
    usual.batch.add({ stream: 'out', text: 'x'.repeat(64 * 1024 - 1) })
    expect(usual.sent).toEqual([])
    usual.batch.add({ stream: 'out', text: 'x' })
    expect(usual.sent).toHaveLength(1)
  })

  it('sends nothing for nothing, and nothing twice', () => {
    const { sent, batch } = batching()
    batch.flush()
    vi.advanceTimersByTime(1000)
    expect(sent).toEqual([])
    batch.add({ stream: 'out', text: 'once' })
    batch.flush()
    vi.advanceTimersByTime(1000)
    expect(sent).toEqual([{ stream: 'out', text: 'once' }])
  })
})
