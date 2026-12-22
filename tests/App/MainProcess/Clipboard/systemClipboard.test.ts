import { beforeEach, describe, expect, it, vi } from 'vitest'

// One entry of Electron's clipboard: what a write put there and a read finds.
class HeldEntry {
  public readonly types: string[]
  public constructor(private readonly held: Readonly<Record<string, Blob | string>>) {
    this.types = Object.keys(held)
  }
  public ['getType'](type: string): Promise<Blob | string | undefined> {
    return Promise.resolve(this.held[type])
  }
}

const world = vi.hoisted((): { text: string; entries: unknown[] } => ({ text: '', entries: [] }))

vi.mock('electron', () => ({
  ['ClipboardItem']: HeldEntry,
  clipboard: {
    ['readText']: (): Promise<string> => Promise.resolve(world.text),
    ['writeText']: (text: string): Promise<void> => {
      world.text = text
      return Promise.resolve()
    },
    read: (): Promise<unknown[]> => Promise.resolve(world.entries),
    write: (entries: unknown[]): Promise<void> => {
      world.entries = entries
      return Promise.resolve()
    }
  }
}))

const { SYSTEM_CLIPBOARD } =
  await import('../../../../src/App/MainProcess/Clipboard/systemClipboard')

const raw = (name: string): string => `electron application/osclipboard;format="${name}"`

const heldTypes = (): string[][] =>
  world.entries.map((entry) => (entry instanceof HeldEntry ? entry.types : []))

beforeEach(() => {
  world.text = ''
  world.entries = []
})

describe('SYSTEM_CLIPBOARD', () => {
  it('writes text and reads it back', async () => {
    await SYSTEM_CLIPBOARD.putText('copied')
    await expect(SYSTEM_CLIPBOARD.text()).resolves.toBe('copied')
  })

  it('writes every flavour in one entry, each under its native format name', async () => {
    await SYSTEM_CLIPBOARD.putFlavours([
      { format: 'text/uri-list', buffer: Buffer.from('file:///tmp/a.txt') },
      { format: 'x-special/gnome-copied-files', buffer: Buffer.from('copy\nfile:///tmp/a.txt') }
    ])
    expect(heldTypes()).toEqual([[raw('text/uri-list'), raw('x-special/gnome-copied-files')]])
    const flavours = SYSTEM_CLIPBOARD.flavours()
    await expect(flavours.bytesOf('x-special/gnome-copied-files')).resolves.toEqual(
      Buffer.from('copy\nfile:///tmp/a.txt')
    )
  })

  it('reads a flavour held under its plain name, from whichever entry holds it', async () => {
    world.entries = [
      new HeldEntry({ 'text/plain': 'a.txt' }),
      new HeldEntry({ 'text/uri-list': new Blob(['file:///tmp/a.txt']) })
    ]
    const flavours = SYSTEM_CLIPBOARD.flavours()
    await expect(flavours.bytesOf('text/uri-list')).resolves.toEqual(
      Buffer.from('file:///tmp/a.txt')
    )
  })

  it('reads nothing for a flavour that is absent, or held as anything but bytes', async () => {
    world.entries = [new HeldEntry({ 'text/plain': 'a.txt' })]
    const flavours = SYSTEM_CLIPBOARD.flavours()
    await expect(flavours.bytesOf('CF_HDROP')).resolves.toHaveLength(0)
    await expect(flavours.bytesOf('text/plain')).resolves.toHaveLength(0)
  })

  it('writes a picture as a PNG', async () => {
    await SYSTEM_CLIPBOARD.putPng(Buffer.from('PNG'))
    expect(heldTypes()).toEqual([['image/png']])
  })
})
