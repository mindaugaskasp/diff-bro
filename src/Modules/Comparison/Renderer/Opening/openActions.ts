import type { SideName, SideSource } from '../ComparisonStore/ComparisonState'
import type { ComparisonSelf, LoadActions } from '../ComparisonStore/ComparisonStore'
import { isSemanticPair } from './isSemanticPair'
import { refusalText } from './refusalText'
import type { ComparisonStorePorts } from '../ComparisonStore/ComparisonStorePorts'
import type { LoadedSide } from '../ComparisonStore/LoadedSide'

type Reading = Pick<LoadActions, 'pick' | 'pickPair' | 'drop' | 'place'>
type Receiving = Pick<LoadActions, 'receive' | 'markReading'>
type Several = Pick<LoadActions, 'dropFiles' | 'loadReplacement'>

async function opening(
  this: ComparisonSelf,
  side: SideName,
  read: () => Promise<LoadedSide | null>
): Promise<LoadedSide | null> {
  this.openingSide = side
  try {
    return await read()
  } finally {
    this.openingSide = null
    this.readingSide = null
  }
}

function reading(ports: ComparisonStorePorts): Reading & ThisType<ComparisonSelf> {
  return {
    // Replacing a side of a complete comparison that is not saved would
    // throw it away, so that asks first. A refused file goes on to say why.
    async pick(side): Promise<void> {
      const file = await opening.call(this, side, async () => ports.files.pick(side))
      if (!file) return
      const isLosing = this.isReady() && !this.diffSaved && file.error === undefined
      if (isLosing) this.pendingPick = { side, file }
      else this.receive(side, file)
    },
    async pickPair(): Promise<void> {
      await this.dropFiles(await ports.files.pickPair())
    },
    async drop(side, path): Promise<void> {
      this.receive(side, await opening.call(this, side, async () => ports.files.read(path, false)))
    },
    // A file main has read already is not read again: that asked about a
    // large file twice.
    async place(side, source): Promise<void> {
      const file =
        typeof source === 'string'
          ? await opening.call(this, side, async () => ports.files.read(source, false))
          : source
      this.receive(side, file)
    }
  }
}

function receiving(): Receiving & ThisType<ComparisonSelf> {
  return {
    markReading(): void {
      this.readingSide = this.openingSide
    },
    receive(side, file): void {
      if (!file) return
      const refusal = refusalText(file)
      if (refusal !== null) this.showNotice(refusal)
      if (file.error !== undefined) return
      this[side] = file
      this.mode = 'files'
      this.diffSaved = false
      this.semanticView = isSemanticPair(this)
    }
  }
}

// Two or more files fill both sides; one fills the first empty side.
async function fillEmpty(
  ...[self, first, sources]: [ComparisonSelf, SideSource, readonly SideSource[]]
): Promise<void> {
  const [second] = sources.slice(1)
  if (second === undefined) {
    await self.place(self.left ? 'right' : 'left', first)
    return
  }
  await self.place('left', first)
  await self.place('right', second)
}

// One file dropped on a side goes onto it, whatever is loaded.
async function isPlacedOnSide(
  ...[self, sources, side]: [ComparisonSelf, readonly SideSource[], SideName | null]
): Promise<boolean> {
  const [only] = sources
  if (side === null || sources.length !== 1 || only === undefined) return false
  await self.place(side, only)
  return true
}

function several(): Several & ThisType<ComparisonSelf> {
  return {
    async dropFiles(sources, targetSide = null): Promise<void> {
      const kept = sources.slice(0, 2)
      const [first] = kept
      if (first === undefined || (await isPlacedOnSide(this, sources, targetSide))) return
      if (!this.isReady()) return fillEmpty(this, first, sources)
      // A complete comparison that is not saved would be thrown away.
      if (this.diffSaved) return this.loadReplacement(kept)
      this.pendingReplace = kept
    },
    // One file lands on the left and waits for a second.
    async loadReplacement(sources): Promise<void> {
      const [first, second] = sources
      this.clear()
      if (first !== undefined) await this.place('left', first)
      if (second !== undefined) await this.place('right', second)
    }
  }
}

// Getting files onto the two sides.
export function openActions(ports: ComparisonStorePorts): LoadActions & ThisType<ComparisonSelf> {
  return { ...reading(ports), ...receiving(), ...several() }
}
