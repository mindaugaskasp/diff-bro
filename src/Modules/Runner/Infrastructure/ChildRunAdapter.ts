import { outputMeter } from './outputMeter'
import type { Exit } from '../Application/Ports/Exit'
import type { RunControl } from '../Application/Ports/RunControl'
import type { Spawning } from '../Application/Ports/Spawning'
import type { Child } from './Child'

const DEFAULT_TIMEOUT_MS = 2 * 60_000
const DEFAULT_OUTPUT_BYTES = 1024 * 1024
// A grandchild can hold the pipes open past a kill, and the close never comes.
const KILL_GRACE_MS = 1000

// One program, from its start to the one exit it reports.
export class ChildRunAdapter implements RunControl {
  private reason: Exit['reason'] = 'exit'
  private isReported = false
  private isKillAsked = false
  private hasExited = false
  private timer: ReturnType<typeof setTimeout> | null = null
  private readonly startedAt = Date.now()

  public constructor(
    private readonly child: Child,
    private readonly spawning: Spawning,
    private readonly kill: (hasExited: boolean) => void
  ) {
    this.listen()
    this.feed()
  }

  public stop(): void {
    this.terminate('stopped')
  }

  private listen(): void {
    const { child, spawning } = this
    const meter = outputMeter({
      maxOutputBytes: spawning.maxOutputBytes ?? DEFAULT_OUTPUT_BYTES,
      onOutput: spawning.onOutput,
      onFull: () => {
        this.terminate('output-limit')
      }
    })
    for (const [name, pipe] of [['out', child.stdout] as const, ['err', child.stderr] as const]) {
      pipe.setEncoding('utf8')
      pipe.on('data', (raw) => {
        meter(name, raw)
      })
    }
    child.on('error', () => {
      this.reason = 'spawn-error'
      this.report(null, null)
    })
    child.on('exit', () => {
      this.hasExited = true
    })
    child.on('close', (code, signal) => {
      this.report(code, signal)
    })
  }

  private feed(): void {
    // A script that exits without reading its stdin closes the pipe under us.
    this.child.stdin.on('error', () => undefined)
    this.child.stdin.end(this.spawning.stdin)
    const timeoutMs = this.spawning.timeoutMs ?? DEFAULT_TIMEOUT_MS
    if (timeoutMs > 0) {
      this.timer = setTimeout(() => {
        this.terminate('timeout')
      }, timeoutMs)
    }
  }

  private report(code: number | null, signal: string | null): void {
    if (this.isReported) return
    this.isReported = true
    if (this.timer !== null) clearTimeout(this.timer)
    this.spawning.onExit({ reason: this.reason, code, signal, ms: Date.now() - this.startedAt })
  }

  private terminate(reason: Exit['reason']): void {
    if (this.isReported || this.isKillAsked) return
    this.isKillAsked = true
    this.reason = reason
    if (this.timer !== null) clearTimeout(this.timer)
    this.kill(this.hasExited)
    this.timer = setTimeout(() => {
      this.report(null, null)
    }, KILL_GRACE_MS)
  }
}
