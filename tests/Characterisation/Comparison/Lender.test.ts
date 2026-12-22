import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { type Desk, openDesk, openWindow, world } from './lenderSubject'

const MEGABYTE = 1024 * 1024

let folder = ''
let desk: Desk

const fileOf = (name: string, contents: string | Uint8Array): string => {
  const path = join(folder, name)
  writeFileSync(path, contents)
  return path
}

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'diffbro-comparison-lender-'))
  mkdirSync(join(folder, 'profile'))
  desk = await openDesk(join(folder, 'profile'))
})

afterEach(() => {
  rmSync(folder, { recursive: true, force: true })
})

describe('what the Comparison module is lent: the open dialog', () => {
  it('asks over the window whose page asked, naming the side', async () => {
    openWindow('other')
    const asking = openWindow('asking')
    world.picked = { canceled: false, filePaths: [fileOf('a.txt', 'A')] }
    expect(await desk.pick('left', asking.webContents)).toMatchObject({ name: 'a.txt' })
    expect(world.asked).toEqual([
      {
        dialog: 'open',
        parent: asking,
        options: { title: 'dialog.pickFile.left', properties: ['openFile'] }
      }
    ])
    expect(world.told).toEqual(['asking file:reading'])
  })

  it('titles the dialog by the side, and plainly for anything else', async () => {
    await desk.pick('right', {})
    await desk.pick('snippet', {})
    expect(world.asked.map((asked) => asked.options['title'])).toEqual([
      'dialog.pickFile.right',
      'dialog.pickFile.other'
    ])
  })

  it('takes two files from one dialog over the asking window, and vouches for both', async () => {
    const asking = openWindow('asking')
    const paths = [fileOf('a.txt', 'A'), fileOf('b.txt', 'B'), fileOf('c.txt', 'C')]
    world.picked = { canceled: false, filePaths: paths }
    expect(await desk.pickPair(asking.webContents)).toEqual(paths.slice(0, 2))
    expect(world.asked).toEqual([
      {
        dialog: 'open',
        parent: asking,
        options: { title: 'dialog.pickFile.pair', properties: ['openFile', 'multiSelections'] }
      }
    ])
    expect(await desk.read(paths[1] ?? '', {})).toMatchObject({ name: 'b.txt' })
    expect(await desk.read(paths[2] ?? '', {})).toMatchObject({ error: 'not-permitted' })
  })

  it('takes none from a cancelled two-file dialog, asked over no window', async () => {
    world.picked = { canceled: true, filePaths: [fileOf('a.txt', 'A')] }
    expect(await desk.pickPair({ page: 'gone' })).toEqual([])
    expect(world.asked.map((asked) => asked.parent)).toEqual([null])
  })

  it('asks over no window when the page has none', async () => {
    await desk.pick('right', { page: 'gone' })
    expect(world.asked.map((asked) => asked.parent)).toEqual([null])
  })

  it('reads nothing for a cancel, whatever paths came with it, or for no path', async () => {
    world.picked = { canceled: true, filePaths: [fileOf('a.txt', 'A')] }
    expect(await desk.pick('left', {})).toBeNull()
    world.picked = { canceled: false, filePaths: [] }
    expect(await desk.pick('left', {})).toBeNull()
  })
})

describe('what the Comparison module is lent: the save dialog', () => {
  it('asks over the asking window under the export’s title, name and filter', async () => {
    const asking = openWindow('asking')
    world.picked = { canceled: false, filePath: join(folder, 'out.csv') }
    await expect(
      desk.exportText({ text: 'x', name: 'n', format: 'csv' }, asking.webContents)
    ).resolves.toEqual({
      ok: true,
      path: join(folder, 'out.csv')
    })
    expect(world.asked).toEqual([
      {
        dialog: 'save',
        parent: asking,
        options: {
          title: 'export.csv',
          defaultPath: 'n.csv',
          filters: [{ name: 'CSV', extensions: ['csv'] }]
        }
      }
    ])
  })

  it('writes nothing for a cancel, whatever path came with it, or for no path', async () => {
    world.picked = { canceled: true, filePath: join(folder, 'out.csv') }
    expect(await desk.exportText({ text: 'x', name: 'n', format: 'csv' }, {})).toEqual({
      canceled: true
    })
    world.picked = { canceled: false, filePath: '' }
    expect(await desk.exportText({ text: 'x', name: 'n', format: 'csv' }, {})).toEqual({
      canceled: true
    })
    expect(world.asked.map((asked) => asked.parent)).toEqual([null, null])
  })
})

describe('what the Comparison module is lent: the large file question', () => {
  it('asks over the asking window, in the catalogue’s words, with Cancel the default', async () => {
    const asking = openWindow('asking')
    world.sizeLimitsMb = { text: 1 }
    const path = fileOf('big.txt', Buffer.alloc(MEGABYTE + 1, 'a'))
    await desk.allowDrop(path)
    expect(await desk.read(path, asking.webContents)).toBeNull()
    expect(world.asked).toEqual([
      {
        dialog: 'question',
        parent: asking,
        options: {
          type: 'warning',
          title: 'dialog.largeFile.title',
          message: 'dialog.largeFile.message {"name":"big.txt","size":"1.0"}',
          detail: 'dialog.largeFile.detail',
          buttons: ['dialog.largeFile.loadAnyway', 'common.cancel'],
          defaultId: 1,
          cancelId: 1
        }
      }
    ])
  })

  it('loads the file on any button but Cancel', async () => {
    world.sizeLimitsMb = { text: 1 }
    world.pressed = 0
    const path = fileOf('big.txt', Buffer.alloc(MEGABYTE + 1, 'a'))
    await desk.allowDrop(path)
    expect(await desk.read(path, {})).toMatchObject({ size: MEGABYTE + 1 })
    expect(world.asked.map((asked) => asked.parent)).toEqual([null])
  })

  it('reads the limit the person set for the file’s type', async () => {
    world.sizeLimitsMb = { text: 2 }
    world.pressed = 1
    const path = fileOf('mid.txt', Buffer.alloc(MEGABYTE + 1, 'a'))
    await desk.allowDrop(path)
    expect(await desk.read(path, {})).toMatchObject({ size: MEGABYTE + 1 })
    expect(world.asked).toEqual([])
  })
})

describe('what the Comparison module is lent: the clipboard', () => {
  it('reads a file a file manager copied, from the clipboard’s bytes', async () => {
    const path = fileOf('copied.txt', 'C')
    world.clipboardBytes.set('text/uri-list', Buffer.from(`${pathToFileURL(path).href}\r\n`))
    expect(await desk.clipboardFiles({})).toMatchObject([{ name: 'copied.txt', content: 'C' }])
  })

  it('reads a file a file manager copied, from the clipboard’s text', async () => {
    const path = fileOf('named.txt', 'N')
    world.clipboardText.set('public.file-url', pathToFileURL(path).href)
    expect(await desk.clipboardFiles({})).toMatchObject([{ name: 'named.txt', content: 'N' }])
  })

  it('reads nothing from an empty clipboard', async () => {
    expect(await desk.clipboardFiles({})).toEqual([])
  })
})
