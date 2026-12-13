import type { ComparisonStorePorts } from '../ComparisonStore/ComparisonPorts'
import type { LoadedSide } from '../ComparisonStore/ComparisonState'
import type { ComparisonSelf, DiskActions } from '../ComparisonStore/ComparisonStore'
import { DISK_NOTICE_MS } from './diskNoticeMs'
import { diskNoticeText } from './diskNoticeText'
import { type Moved, type Slot, reloadedSlot } from './reloadedSlot'

const NOTICE_MS = 5000
const SLOTS: readonly Slot[] = ['left', 'right', 'pasteLeftFile', 'pasteRightFile']

type Timer = ReturnType<typeof setTimeout> | undefined
type Following = Pick<DiskActions, 'refreshFromDisk'>
type Labelling = Pick<DiskActions, 'showDiskNotice' | 'dismissDiskNotice'>
type Saying = Pick<DiskActions, 'showNotice' | 'dismissCliBlocked'>

// A pasted side holds a file as its name, its text and where it is.
const keptIn = (slot: Slot, file: LoadedSide): LoadedSide =>
  slot.startsWith('paste') ? { name: file.name, content: file.content, path: file.path } : file

interface SlotMove {
  readonly slot: Slot
  readonly move: Moved
}

// Each slot whose file moved, read one at a time, in slot order.
async function movedSlots(self: ComparisonSelf, ports: ComparisonStorePorts): Promise<SlotMove[]> {
  const moves: SlotMove[] = []
  for (const slot of SLOTS) {
    const move = await reloadedSlot(self[slot], ports)
    if (move) moves.push({ slot, move })
  }
  return moves
}

function following(ports: ComparisonStorePorts): Following & ThisType<ComparisonSelf> {
  return {
    // Files edited elsewhere are followed when the window is looked at
    // again, with one label for all that moved.
    async refreshFromDisk(): Promise<void> {
      const moves = await movedSlots(this, ports)
      for (const { slot, move } of moves) {
        if (move.next) this[slot] = keptIn(slot, move.next)
      }
      if (moves.length === 0) return
      // What was reloaded is no longer the copy in the vault.
      if (moves.some(({ move }) => !move.isHeld)) this.diffSaved = false
      this.showDiskNotice(diskNoticeText(moves.map(({ move }) => move)))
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
