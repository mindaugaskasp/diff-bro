import type { ComparisonSelf, DiskActions } from '../ComparisonStore/ComparisonStore'
import { DISK_NOTICE_MS } from './diskNoticeMs'
import { diskNoticeText } from './diskNoticeText'
import { type Slot, reloadedSlot } from './reloadedSlot'
import type { ComparisonStorePorts } from '../ComparisonStore/ComparisonStorePorts'
import type { LoadedSide } from '../ComparisonStore/LoadedSide'
import type { PasteFile } from '../ComparisonStore/PasteFile'
import type { Moved } from './Moved'

const NOTICE_MS = 5000
const SLOTS: readonly Slot[] = ['left', 'right', 'pasteLeftFile', 'pasteRightFile']

type Timer = ReturnType<typeof setTimeout> | undefined
type Following = Pick<DiskActions, 'refreshFromDisk'>
type Labelling = Pick<DiskActions, 'showDiskNotice' | 'dismissDiskNotice'>
type Saying = Pick<DiskActions, 'showNotice' | 'dismissCliBlocked'>

// A pasted side holds a dropped file as its name, its text and where it is,
// and one carried over from the comparison whole.
function keptIn(self: ComparisonSelf, slot: Slot, file: LoadedSide): PasteFile {
  const held: PasteFile | null = self[slot]
  if (!slot.startsWith('paste')) return file
  if (held?.isCarried === true) return { ...file, isCarried: true }
  return { name: file.name, content: file.content, path: file.path }
}

interface SlotMove {
  readonly slot: Slot
  readonly path: LoadedSide['path']
  readonly move: Moved
}

// Each slot whose file moved, read one at a time, in slot order.
async function movedSlots(self: ComparisonSelf, ports: ComparisonStorePorts): Promise<SlotMove[]> {
  const moves: SlotMove[] = []
  for (const slot of SLOTS) {
    const held = self[slot]
    if (!held) continue
    const move = await reloadedSlot(held, ports)
    if (move) moves.push({ slot, path: held.path, move })
  }
  return moves
}

// A side and its pasted input holding the same file are one file moved.
const movesPerFile = (moves: readonly SlotMove[]): Moved[] => [
  ...new Map(moves.map(({ path, move }) => [path, move])).values()
]

function following(ports: ComparisonStorePorts): Following & ThisType<ComparisonSelf> {
  return {
    // Files edited elsewhere are followed when the window is looked at
    // again, with one label for all that moved.
    async refreshFromDisk(): Promise<void> {
      const moves = await movedSlots(this, ports)
      for (const { slot, move } of moves) {
        if (move.next) this[slot] = keptIn(this, slot, move.next)
      }
      if (moves.length === 0) return
      // What was reloaded is no longer the copy in the vault.
      if (moves.some(({ move }) => !move.isHeld)) this.diffSaved = false
      this.showDiskNotice(diskNoticeText(movesPerFile(moves)))
    }
  }
}

function labelling(): Labelling & ThisType<ComparisonSelf> {
  let timer: Timer
  return {
    showDiskNotice(text): void {
      this.diskNotice = text
      clearTimeout(timer)
      timer = setTimeout(() => {
        this.diskNotice = null
      }, DISK_NOTICE_MS)
    },
    dismissDiskNotice(): void {
      clearTimeout(timer)
      this.diskNotice = null
    }
  }
}

function saying(): Saying & ThisType<ComparisonSelf> {
  let timer: Timer
  return {
    showNotice(text): void {
      this.notice = text
      clearTimeout(timer)
      timer = setTimeout(() => {
        this.notice = null
      }, NOTICE_MS)
    },
    dismissCliBlocked(): void {
      this.cliBlocked = null
      this.blockedFiles = []
    }
  }
}

export function diskActions(ports: ComparisonStorePorts): DiskActions & ThisType<ComparisonSelf> {
  return { ...following(ports), ...labelling(), ...saying() }
}
