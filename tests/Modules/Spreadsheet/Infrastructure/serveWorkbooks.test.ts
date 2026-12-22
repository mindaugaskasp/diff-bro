import { describe, expect, it } from 'vitest'
import { XlsxError } from '../../../../src/Modules/Spreadsheet/Domain/Xlsx/XlsxError'
import { serveWorkbooks } from '../../../../src/Modules/Spreadsheet/Infrastructure/serveWorkbooks'
import { WORKBOOK_READY } from '../../../../src/Modules/Spreadsheet/Infrastructure/workbookReady'

type Parse = Parameters<typeof serveWorkbooks>[1]

function servedThread(parse: Parse): { posted: unknown[]; ask: (request: unknown) => void } {
  const posted: unknown[] = []
  const hearers: ((request: unknown) => void)[] = []
  serveWorkbooks(
    {
      on: (_event, hear) => hearers.push(hear),
      postMessage: (reply) => posted.push(reply)
    },
    parse
  )
  return {
    posted,
    ask: (request): void => {
      for (const hear of hearers) hear(request)
    }
  }
}

const refusing =
  (fault: unknown): Parse =>
  () => {
    throw fault
  }

describe('a workbook thread', () => {
  it('says it is ready, then answers bytes with their sheets under the cap it was sent', () => {
    const limits: unknown[] = []
    const thread = servedThread((bytes, given) => {
      limits.push(given)
      return { sheets: [{ name: `Sheet of ${String(bytes.length)}` }] }
    })
    thread.ask({ bytes: new Uint8Array(3), maxInputBytes: 64 })
    expect(thread.posted).toEqual([WORKBOOK_READY, { ok: true, sheets: [{ name: 'Sheet of 3' }] }])
    expect(limits).toEqual([{ maxInputBytes: 64 }])
  })

  it('answers a refused workbook with the reader’s code and words', () => {
    const thread = servedThread(refusing(new XlsxError('doctype', 'a DOCTYPE is refused')))
    thread.ask({ bytes: new Uint8Array(1), maxInputBytes: 64 })
    expect(thread.posted[1]).toEqual({
      ok: false,
      code: 'doctype',
      message: 'a DOCTYPE is refused'
    })
  })

  it('answers any other fault as a workbook that does not parse', () => {
    const failing = servedThread(refusing(new RangeError('Invalid string length')))
    failing.ask({ bytes: new Uint8Array(1), maxInputBytes: 64 })
    const wordless = servedThread(refusing('a bomb'))
    wordless.ask({ bytes: new Uint8Array(1), maxInputBytes: 64 })
    expect([failing.posted[1], wordless.posted[1]]).toEqual([
      { ok: false, code: 'parse', message: 'Invalid string length' },
      { ok: false, code: 'parse', message: 'unreadable spreadsheet' }
    ])
  })

  it('refuses what is not a request without reading anything', () => {
    const thread = servedThread(refusing(new Error('never asked')))
    thread.ask({ bytes: 'text', maxInputBytes: 64 })
    expect(thread.posted[1]).toEqual({
      ok: false,
      code: 'format',
      message: 'not a workbook request'
    })
  })
})
