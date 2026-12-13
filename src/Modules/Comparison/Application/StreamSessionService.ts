import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { LineIndex } from '../Domain/LineIndex/LineIndex'
import { lineWindow } from '../Domain/LineIndex/lineWindow'
import { MAX_INDEXED_LINES } from '../Domain/LineIndex/maxIndexedLines'
import type { Readers } from './Ports/Readers'
import type { ReadGateService } from './ReadGateService'

// Each holds two indexes, about sixty-four megabytes each at the line cap,
// so this is a memory ceiling and not a convenience.
const MAX_SESSIONS = 4
const MAX_CACHED_INDEXES = 4

export interface StreamPorts {
  readonly gate: ReadGateService
  readonly readers: Readers
  readonly newToken: () => string
}

export interface StreamOpened {
  readonly token: string
  readonly runs: Int32Array<ArrayBuffer>
  readonly additions: number
  readonly deletions: number
  readonly isApproximate: boolean
  readonly leftLines: number
  readonly rightLines: number
  readonly isTruncated: boolean
  readonly maxLines: number
}

interface Session {
  readonly left: LineIndex
  readonly right: LineIndex
}

type LinesRefusal = 'no-session' | 'bad-args' | 'bad-range' | 'unreadable'

function dropOldest(kept: Map<string, unknown>, limit: number): void {
  for (const oldest of [...kept.keys()].slice(0, Math.max(0, kept.size - limit)))
    kept.delete(oldest)
}

// The streamed comparison's sessions. A window is handed an alignment and
// then asks for the lines it is showing. It never names a path here, only a
// token issued for a pair of paths the gate had already vouched for.
export class StreamSessionService {
  private readonly sessions = new Map<string, Session>()
  private readonly indexes = new Map<string, LineIndex>()

  public constructor(private readonly ports: StreamPorts) {}

  public async open(
    leftPath: unknown,
    rightPath: unknown
  ): Promise<Result<StreamOpened, 'not-permitted' | 'unreadable'>> {
    const { gate } = this.ports
    if (!gate.mayRead(leftPath) || !gate.mayRead(rightPath)) return err('not-permitted')
    try {
      return ok(this.openSession(await this.indexOnce(leftPath), await this.indexOnce(rightPath)))
    } catch {
      return err('unreadable')
    }
  }

  public async lines(asked: unknown): Promise<Result<string[], LinesRefusal>> {
    const token: unknown = Reflect.get(Object(asked), 'token')
    const session = typeof token === 'string' ? this.sessions.get(token) : undefined
    if (!session) return err('no-session')
    const window = lineWindow(asked, { left: session.left.count, right: session.right.count })
    if (!window.ok) return window
    const { side, from, to: until } = window.value
    try {
      return ok(await this.ports.readers.indexedLines(session[side], from, until))
    } catch {
      return err('unreadable')
    }
  }

  public close(token: unknown): void {
    if (typeof token === 'string') this.sessions.delete(token)
  }

  private openSession(left: LineIndex, right: LineIndex): StreamOpened {
    const token = this.ports.newToken()
    this.sessions.set(token, { left, right })
    dropOldest(this.sessions, MAX_SESSIONS)
    return {
      token,
      ...this.ports.readers.diffDigests(left, right),
      leftLines: left.count,
      rightLines: right.count,
      isTruncated: left.isTruncated || right.isTruncated,
      maxLines: MAX_INDEXED_LINES
    }
  }

  // An index is kept by the file's identity on disk, so returning to a
  // comparison uses the walk again while an edited file is indexed again.
  private async indexOnce(path: string): Promise<LineIndex> {
    const { readers } = this.ports
    const key = `${path} ${await readers.stampOf(path)}`
    const kept = this.indexes.get(key)
    if (kept) return kept
    const index = await readers.indexFile(path)
    this.indexes.set(key, index)
    dropOldest(this.indexes, MAX_CACHED_INDEXES)
    return index
  }
}
