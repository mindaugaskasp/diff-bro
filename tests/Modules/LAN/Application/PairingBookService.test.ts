import { describe, expect, it } from 'vitest'
import { PairingBookService } from '../../../../src/Modules/LAN/Application/PairingBookService'
import type { PairingView } from '../../../../src/Modules/LAN/Application/PairingRequest'
import { ANA, wire } from '../fakes'

function bookWith(): { book: PairingBookService; views: PairingView[]; runOut: () => void } {
  const views: PairingView[] = []
  const pending: (() => void)[] = []
  const made = { count: 0 }
  const book = new PairingBookService({
    emit: (view): void => {
      views.push(view)
    },
    timers: { set: (run): number => pending.push(run), clear: (): void => undefined },
    now: (): number => 1000,
    newId: (): string => {
      made.count += 1
      return `request-${String(made.count)}`
    }
  })
  const runOut = (): void => {
    for (const run of pending) run()
  }
  return { book, views, runOut }
}

const opening = { role: 'holder', peerFp: ANA, name: 'Ana', nonce: 'n', stage: 'waiting' } as const

describe('PairingBookService', () => {
  it('opens a request for two minutes, found by its id and by its connection', () => {
    const { book } = bookWith()
    const connection = wire()
    const request = book.open({ ...opening, connection })
    expect(request).toMatchObject({ id: 'request-1', expiresAt: 121_000, isDone: false })
    expect(book.find('request-1')).toBe(request)
    expect(book.byConnection(connection)).toBe(request)
    expect(book.isBusy('holder')).toBe(true)
    expect(book.isBusy('adder')).toBe(false)
  })

  it('ends a request once, closing its connection and telling the screen', () => {
    const { book, views } = bookWith()
    const connection = wire()
    const request = book.open({ ...opening, connection })
    book.finish(request, 'cancelled')
    book.finish(request, 'added')
    expect(views.map((view) => view.stage)).toEqual(['cancelled'])
    expect(connection.seen.closes).toBe(1)
    expect(book.find('request-1')).toBeUndefined()
    expect(book.isBusy('holder')).toBe(false)
  })

  it('says nothing of a silent end', () => {
    const { book, views } = bookWith()
    book.finish(book.open(opening), 'cancelled', true)
    expect(views).toEqual([])
  })

  it('tells the other side when time runs out, and ends every request when told to', () => {
    const { book, views, runOut } = bookWith()
    const connection = wire()
    book.open({ ...opening, connection })
    runOut()
    expect(connection.sent).toEqual([{ type: 'add-result', result: 'expired' }])
    expect(views.map((view) => view.stage)).toEqual(['expired'])
    book.open(opening)
    book.open({ ...opening, role: 'adder' })
    book.finishAll('connection-lost')
    expect(views.map((view) => view.stage)).toEqual([
      'expired',
      'connection-lost',
      'connection-lost'
    ])
  })
})
