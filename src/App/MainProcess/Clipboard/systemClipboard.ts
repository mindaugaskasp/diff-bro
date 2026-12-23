import { ClipboardItem, clipboard } from 'electron'
import type { ClipboardPorts, clipboardFilePaths } from '../../../Modules/Clipboard/index'

type Pasteboard = ClipboardPorts['pasteboard']
type FlavourSource = Parameters<typeof clipboardFilePaths>[0]

const NOTHING = Buffer.alloc(0)

// A native format round-trips under this name. Electron reads text/uri-list
// back under its plain name, so a read asks for both.
const rawFormat = (name: string): string => `electron application/osclipboard;format="${name}"`

type Entries = Awaited<ReturnType<typeof clipboard.read>>

async function bytesIn(entries: Entries, format: string): Promise<Buffer> {
  for (const entry of entries) {
    const type = entry.types.find((held) => held === format || held === rawFormat(format))
    const held = type === undefined ? null : await entry.getType(type)
    if (held instanceof Blob) return Buffer.from(await held.arrayBuffer())
  }
  return NOTHING
}

// Electron's clipboard. Every key is a constant chosen in main: nothing a
// window supplied is ever built into a ClipboardItem.
export const SYSTEM_CLIPBOARD: Pasteboard & {
  readonly flavours: () => FlavourSource
  readonly putPng: (png: Buffer) => Promise<void>
} = {
  text: async () => clipboard.readText(),
  putText: async (text) => clipboard.writeText(text),
  // One write carries every flavour: a second write would replace the first.
  putFlavours: async (flavours) =>
    clipboard.write([
      new ClipboardItem(
        Object.fromEntries(
          flavours.map(({ format, buffer }) => [rawFormat(format), new Blob([buffer])])
        )
      )
    ]),
  // One read of the clipboard, asked format by format.
  flavours: () => {
    const entries = clipboard.read()
    return { bytesOf: async (format) => bytesIn(await entries, format) }
  },
  putPng: async (png) =>
    clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })])
}
