import { mkdirSync, mkdtempSync, readFileSync, rmSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { sampleParts, xlsxOf } from '../Spreadsheet/xlsxParts'
import { type Gate, openGate } from './gateSubject'

const MEGABYTE = 1024 * 1024
const STREAM_THRESHOLD = 32 * MEGABYTE

let folder = ''
let gate: Gate

const pathOf = (name: string): string => join(folder, name)

function fileOf(name: string, contents: string | Uint8Array): string {
  writeFileSync(pathOf(name), contents)
  return pathOf(name)
}

// A file the person dropped on the window, which is what makes it readable.
async function droppedFile(name: string, contents: string | Uint8Array): Promise<string> {
  const path = fileOf(name, contents)
  await gate.allowDrop(path)
  return path
}

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'diffbro-gate-'))
  mkdirSync(pathOf('profile'))
  gate = await openGate(pathOf('profile'))
})

afterEach(() => {
  rmSync(folder, { recursive: true, force: true })
})

describe('what makes a path readable', () => {
  it('is nothing a window says: a path it only names is refused', async () => {
    const path = fileOf('secret.txt', 'key material')
    expect(await gate.read(path)).toEqual({ refusal: 'not-permitted' })
    expect(gate.mayRead(path)).toBe(false)
    for (const odd of [undefined, null, 7, '', { path }]) {
      expect(await gate.read(odd)).toEqual({ refusal: 'not-permitted' })
      expect(gate.mayRead(odd)).toBe(false)
    }
  })

  it('is the open dialog: the file picked is read, and can be read again', async () => {
    gate.script.openPath = fileOf('picked.txt', 'one\ntwo\n')
    expect(await gate.pick('left')).toEqual({
      path: pathOf('picked.txt'),
      name: 'picked.txt',
      content: 'one\ntwo\n',
      encoding: 'UTF-8',
      size: 8
    })
    expect(gate.script.dialogs).toEqual([{ title: 'Select left file', properties: ['openFile'] }])
    expect(await gate.read(pathOf('picked.txt'))).toMatchObject({ content: 'one\ntwo\n' })
  })

  it('reads nothing when the open dialog is closed', async () => {
    expect(await gate.pick('right')).toBeNull()
    expect(gate.script.told).toEqual([])
  })

  it('tells the asking window once it reads the file picked', async () => {
    gate.script.openPath = fileOf('picked.txt', 'one\n')
    await gate.pick('left')
    expect(gate.script.told).toEqual(['file:reading'])
  })

  it('is a real drop, which the preload vouches for', async () => {
    const path = await droppedFile('dropped.txt', 'dropped')
    expect(gate.mayRead(path)).toBe(true)
    expect(await gate.read(path)).toMatchObject({ name: 'dropped.txt', content: 'dropped' })
    await gate.allowDrop('')
    await gate.allowDrop(7)
    expect(gate.mayRead('')).toBe(false)
  })

  it("is the app's own command line", async () => {
    const path = fileOf('typed.txt', 'typed')
    gate.allowCli(path)
    expect(await gate.read(path)).toMatchObject({ content: 'typed' })
  })

  it('is the same file however its path is spelled', async () => {
    const path = await droppedFile('spelled.txt', 'x')
    expect(gate.mayRead(join(folder, 'profile', '..', 'spelled.txt'))).toBe(true)
    expect(await gate.read(`${folder}/./spelled.txt`)).toMatchObject({ content: 'x' })
    expect(path).toBe(pathOf('spelled.txt'))
  })

  it('never reaches into the profile folder, whatever vouched for the path', async () => {
    const key = fileOf(join('profile', 'vault.key'), 'key material')
    await gate.allowDrop(key)
    gate.allowCli(key)
    await gate.allowDrop(gate.profile)
    expect(await gate.read(key)).toEqual({ refusal: 'not-permitted' })
    expect(gate.mayRead(key)).toBe(false)
    expect(gate.mayRead(gate.profile)).toBe(false)
    const beside = await droppedFile('profile-notes.txt', 'beside, not inside')
    expect(gate.mayRead(beside)).toBe(true)
  })

  it('remembers sixty-four paths, the oldest forgotten first, and a path vouched for again is new', async () => {
    const first = await droppedFile('first.txt', '1')
    const second = await droppedFile('second.txt', '2')
    for (let extra = 0; extra < 62; extra += 1)
      await gate.allowDrop(pathOf(`extra-${extra.toString()}.txt`))
    expect(gate.mayRead(first)).toBe(true)
    await gate.allowDrop(first)
    await gate.allowDrop(pathOf('one-more.txt'))
    expect(gate.mayRead(second)).toBe(false)
    expect(gate.mayRead(first)).toBe(true)
  })

  it('takes two files a file manager copied, skipping what is no file or is in the profile', async () => {
    fileOf('a.txt', 'A')
    fileOf('b.txt', 'B')
    fileOf('c.txt', 'C')
    fileOf(join('profile', 'vault.key'), 'key')
    gate.script.clipboardPaths = [pathOf('gone.txt'), pathOf('a.txt')]
    expect(await gate.clipboardFiles()).toMatchObject([{ name: 'a.txt', content: 'A' }])
    gate.script.clipboardPaths = [join(gate.profile, 'vault.key'), folder]
    expect(await gate.clipboardFiles()).toEqual([])
    gate.script.clipboardPaths = [pathOf('a.txt'), pathOf('b.txt'), pathOf('c.txt')]
    expect(await gate.clipboardFiles()).toMatchObject([{ name: 'a.txt' }, { name: 'b.txt' }])
    expect(gate.mayRead(pathOf('b.txt'))).toBe(true)
    expect(gate.mayRead(pathOf('c.txt'))).toBe(false)
  })
})

describe('reading a file', () => {
  it('decodes text and says which encoding it used', async () => {
    const path = await droppedFile('utf8.txt', 'héllo wörld — plain enough')
    expect(await gate.read(path)).toEqual({
      path,
      name: 'utf8.txt',
      content: 'héllo wörld — plain enough',
      encoding: 'UTF-8',
      size: 30
    })
  })

  it('refuses a file with a NUL in its first eight kilobytes as binary, and reads one with it later', async () => {
    const early = await droppedFile(
      'early.bin',
      Buffer.concat([Buffer.from('abc'), Buffer.alloc(1)])
    )
    expect(await gate.read(early)).toEqual({ refusal: 'binary', name: 'early.bin', path: early })
    const late = Buffer.concat([Buffer.alloc(8192, 'a'), Buffer.alloc(1), Buffer.from('z')])
    expect(await gate.read(await droppedFile('late.txt', late))).toMatchObject({ size: 8194 })
  })

  it('reads a workbook in main and hands over its sheets', async () => {
    const path = await droppedFile('budget.XLSX', xlsxOf(sampleParts()))
    const served = await gate.read(path)
    expect(served).toMatchObject({ path, name: 'budget.XLSX', kind: 'spreadsheet' })
    expect(served?.['sheets']).toMatchObject([{ name: 'Budget' }])
    expect(served).not.toHaveProperty('content')
  })

  it('says why a workbook that does not parse was refused', async () => {
    const broken = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from('not a zip')])
    const path = await droppedFile('broken.xlsx', broken)
    const served = await gate.read(path)
    expect(served).toMatchObject({ refusal: 'xlsx', name: 'broken.xlsx', path })
    expect(typeof served?.['message']).toBe('string')
  })

  it('reads a workbook only by its extension and its first four bytes together', async () => {
    const zipped = await droppedFile('archive.zip', xlsxOf(sampleParts()))
    expect(await gate.read(zipped)).toMatchObject({ refusal: 'binary' })
    const named = await droppedFile('notes.xlsx', 'just text')
    expect(await gate.read(named)).toMatchObject({ content: 'just text' })
  })

  it('answers a shape for a path that is a folder or is gone', async () => {
    await gate.allowDrop(folder)
    expect(await gate.read(folder)).toMatchObject({ refusal: 'unreadable', path: folder })
    const gone = pathOf('gone.txt')
    await gate.allowDrop(gone)
    const served = await gate.read(gone)
    expect(served).toMatchObject({ refusal: 'unreadable', name: 'gone.txt', path: gone })
    expect(served?.['message']).toMatch(/ENOENT/u)
  })
})

describe('a large file', () => {
  it('is loaded without a word up to ten megabytes of text', async () => {
    const path = await droppedFile('ten.txt', '')
    truncateSync(path, 10 * MEGABYTE)
    expect(await gate.read(path)).not.toBeNull()
    expect(gate.script.prompts).toEqual([])
  })

  it('is asked about past the limit, and loaded when the person says so', async () => {
    gate.script.sizeLimitsMb = { text: 1 }
    const path = await droppedFile('big.txt', Buffer.alloc(MEGABYTE + 1, 'a'))
    expect(await gate.read(path)).toMatchObject({ size: MEGABYTE + 1 })
    expect(gate.script.prompts).toMatchObject([
      { type: 'warning', buttons: ['Load anyway', 'Cancel'], defaultId: 1, cancelId: 1 }
    ])
    expect(gate.script.prompts[0]?.['message']).toContain('big.txt')
    expect(gate.script.prompts[0]?.['message']).toContain('1.0')
  })

  it('is not loaded when the person declines, and never asked about on a quiet read', async () => {
    gate.script.sizeLimitsMb = { text: 1 }
    const path = await droppedFile('big.txt', Buffer.alloc(MEGABYTE + 1, 'a'))
    gate.script.shouldLoadLarge = false
    expect(await gate.read(path)).toBeNull()
    expect(await gate.read(path, true)).toBeNull()
    expect(gate.script.prompts).toHaveLength(1)
    expect(await gate.read(path, false)).toBeNull()
    expect(gate.script.prompts).toHaveLength(2)
  })

  it.each([
    [{ text: 0.5 }, 10],
    [{ text: 'many' }, 10],
    [{ text: 20 }, 20],
    [{ spreadsheet: 2 }, 10],
    [undefined, 10]
  ])(
    'is past the limit the person set as %j at %i megabytes of text',
    async (limits, megabytes) => {
      gate.script.sizeLimitsMb = limits
      const under = await droppedFile('under.txt', '')
      truncateSync(under, megabytes * MEGABYTE)
      await gate.read(under, true)
      const over = await droppedFile('over.txt', '')
      truncateSync(over, megabytes * MEGABYTE + 1)
      expect(await gate.read(over, true)).toBeNull()
      expect(await gate.read(under, true)).not.toBeNull()
    }
  )

  it('caps a workbook limit the person set at a hundred megabytes', async () => {
    gate.script.sizeLimitsMb = { spreadsheet: 500 }
    const path = await droppedFile('sheet.xlsx', '')
    truncateSync(path, 100 * MEGABYTE + 1)
    expect(await gate.read(path, true)).toBeNull()
    truncateSync(path, 100 * MEGABYTE)
    expect(await gate.read(path, true)).toMatchObject({ refusal: 'binary' })
  })

  it('has a limit of its own as a workbook: twenty-five megabytes unless set', async () => {
    const path = await droppedFile('sheet.xlsx', '')
    truncateSync(path, 25 * MEGABYTE + 1)
    expect(await gate.read(path, true)).toBeNull()
    gate.script.sizeLimitsMb = { spreadsheet: 26 }
    expect(await gate.read(path, true)).not.toBeNull()
  })

  it('is handed over as a descriptor to stream past thirty-two megabytes of text, unasked and unread', async () => {
    const path = await droppedFile('huge.log', '')
    truncateSync(path, STREAM_THRESHOLD + 1)
    gate.script.shouldLoadLarge = false
    expect(await gate.read(path)).toEqual({
      path,
      name: 'huge.log',
      size: STREAM_THRESHOLD + 1,
      kind: 'streamed'
    })
    expect(gate.script.prompts).toEqual([])
    truncateSync(path, STREAM_THRESHOLD)
    expect(await gate.read(path, true)).toBeNull()
  })
})

describe("writing a window's text to a file", () => {
  it('asks where, under a name and an extension main decides, and writes the text', async () => {
    gate.script.savePath = pathOf('out.html')
    const asked = { text: '<p>diff</p>', name: 'a ↔ b', format: 'html' }
    expect(await gate.exportFile(asked)).toEqual({ path: pathOf('out.html') })
    expect(readFileSync(pathOf('out.html'), 'utf8')).toBe('<p>diff</p>')
    expect(gate.script.dialogs).toMatchObject([
      { defaultPath: 'a ↔ b.html', filters: [{ name: 'HTML', extensions: ['html'] }] }
    ])
  })

  it('writes nothing when the dialog is closed', async () => {
    expect(await gate.exportFile({ text: 'x', name: 'n', format: 'csv' })).toEqual({
      isCancelled: true
    })
  })

  it.each([
    [undefined],
    [null],
    [{ text: 'x', name: 'n', format: 'exe' }],
    [{ text: 'x', name: 'n', format: 'constructor' }],
    [{ text: 7, name: 'n', format: 'html' }],
    [{ name: 'n', format: 'html' }]
  ])('refuses %j before any dialog', async (asked) => {
    gate.script.savePath = pathOf('out.bin')
    expect(await gate.exportFile(asked)).toEqual({ refusal: 'bad-args' })
    expect(gate.script.dialogs).toEqual([])
  })

  it('makes no path readable by writing it', async () => {
    gate.script.savePath = pathOf('written.txt')
    await gate.exportFile({ text: 'x', name: 'written', format: 'text' })
    expect(gate.mayRead(pathOf('written.txt'))).toBe(false)
  })
})
