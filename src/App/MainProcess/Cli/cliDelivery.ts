import { appendLog } from '../ErrorLog/appendLog'
import { ensureMainWindow } from '../Window/ensureMainWindow'
import { fieldOf } from '../Legacy/fieldOf'

// What a command is delivered as: anything the renderer is told by name.
type Delivered = Readonly<Record<string, unknown>> & { readonly name: string }

interface Page {
  send(channel: string, command: Delivered): void
  isDestroyed(): boolean
}

const isPage = (sender: unknown): sender is Page =>
  typeof fieldOf(sender, 'send') === 'function' &&
  typeof fieldOf(sender, 'isDestroyed') === 'function'

const held: { pending: Delivered | null; listener: Page | null } = { pending: null, listener: null }

function deliver(command: Delivered): void {
  const shown = ensureMainWindow()
  const live = held.listener?.isDestroyed() === false ? held.listener : null
  const context = { live: live !== null, win: shown !== null }
  appendLog({ source: 'cli', level: 'info', message: `deliver ${command.name}`, context })
  if (live) live.send('cli:command', command)
  else held.pending = command
  shown?.focus()
}

// A command can arrive before any window exists (a cold `diffbro compare …`),
// so it waits here until the renderer says it is listening.
export const CLI_DELIVERY = {
  deliver,
  rendererReady: (sender: unknown): void => {
    if (!isPage(sender)) return
    held.listener = sender
    if (held.pending === null) return
    sender.send('cli:command', held.pending)
    held.pending = null
  }
}
