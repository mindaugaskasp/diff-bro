import type { WorkbookThread } from '../Application/Ports/WorkbookThread'
import { XlsxError } from '../Domain/Xlsx/XlsxError'
import { WORKBOOK_READY } from './workbookReady'
import { WorkbookReplySchema } from './WorkbookReplySchema'
import type { WorkbookWorkerPorts } from './WorkbookWorkerPorts'

interface Request {
  readonly bytes: Uint8Array<ArrayBuffer>
  readonly maxInputBytes: number
}

type Outcome =
  | { readonly kind: 'reply'; readonly reply: unknown }
  | { readonly kind: 'unavailable'; readonly fault: unknown }

const refusal = (message: string): Outcome => ({
  kind: 'reply',
  reply: { ok: false, code: 'parse', message }
})
const UNREADABLE = refusal('the spreadsheet could not be read')
const TOO_SLOW = refusal('the spreadsheet took too long to read')

// Only a buffer that is the bytes and nothing else may be given away: a
// window onto a pooled buffer would take its neighbours with it.
function givenAway(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const { buffer } = bytes
  const isWhole = buffer instanceof ArrayBuffer && bytes.byteLength === buffer.byteLength
  return isWhole ? new Uint8Array(buffer) : new Uint8Array(bytes)
}

// The bytes are handed over once the thread says it is ready, so a thread
// that never loads has taken nothing.
function outcomeOf(thread: WorkbookThread, request: Request, timeoutMs: number): Promise<Outcome> {
  return new Promise((resolve) => {
    let isReady = false
    const timer = setTimeout(() => {
      resolve(TOO_SLOW)
    }, timeoutMs)
    const settle = (outcome: Outcome): void => {
      clearTimeout(timer)
      resolve(outcome)
    }
    thread.on('message', (told) => {
      if (isReady) {
        settle({ kind: 'reply', reply: told })
        return
      }
      if (told !== WORKBOOK_READY) return
      isReady = true
      thread.postMessage(request, [request.bytes.buffer])
    })
    thread.on('error', (fault) => {
      settle(isReady ? UNREADABLE : { kind: 'unavailable', fault })
    })
    thread.on('exit', () => {
      settle(UNREADABLE)
    })
  })
}

function sheetsOf(reply: unknown): unknown[] {
  const read = WorkbookReplySchema.safeParse(reply)
  if (!read.success) throw new XlsxError('parse', 'the spreadsheet could not be read')
  if (!read.data.ok) throw new XlsxError(read.data.code, read.data.message)
  return read.data.sheets
}

// A workbook read on a thread of its own. Rejects with an XlsxError, as the reader throws one.
export class WorkbookWorkerGateway {
  private isUnavailable = false

  public constructor(private readonly ports: WorkbookWorkerPorts) {}

  // The bytes are given up to the thread: the caller's array is empty afterwards.
  public async sheets(bytes: Uint8Array, maxInputBytes: number): Promise<unknown[]> {
    const thread = this.startedThread()
    if (!thread) return this.ports.parseHere(bytes, maxInputBytes)
    const request = { bytes: givenAway(bytes), maxInputBytes }
    const outcome = await outcomeOf(thread, request, this.ports.timeoutMs)
    void thread.terminate()
    if (outcome.kind === 'reply') return sheetsOf(outcome.reply)
    this.giveUp(outcome.fault)
    return this.ports.parseHere(bytes, maxInputBytes)
  }

  private startedThread(): WorkbookThread | null {
    if (this.isUnavailable) return null
    try {
      return this.ports.spawn()
    } catch (fault) {
      this.giveUp(fault)
      return null
    }
  }

  private giveUp(fault: unknown): void {
    this.isUnavailable = true
    this.ports.noteUnavailable(fault)
  }
}
