import { defineStore } from 'pinia'
import type { MergeActions, MergeSelf, MergeStoreDefinition, MergeStorePorts } from './MergeStore'
import { openedMerge } from './openedMerge'
import type { MergeState } from './MergeState'

type Working = Pick<MergeActions, 'begin' | 'markResolved' | 'step' | 'setMerged'> &
  Pick<MergeActions, 'remaining' | 'canSave' | 'isWalkShown'>
type Ending = Pick<MergeActions, 'save' | 'close' | 'dismiss'>

function working(): Working & ThisType<MergeSelf> {
  return {
    begin(shown): void {
      Object.assign(this, openedMerge(shown), { isSaved: false, at: 0, isOpen: true })
    },
    markResolved(index): void {
      this.regions = this.regions.map((region, place) =>
        place === index ? { ...region, isResolved: true } : region
      )
    },
    step(delta): void {
      const total = this.regions.length
      if (total > 0) this.at = (this.at + delta + total) % total
    },
    setMerged(text): void {
      this.merged = text
    },
    remaining(): number {
      return this.regions.filter((region) => !region.isResolved).length
    },
    canSave(): boolean {
      return this.error === '' && this.remaining() === 0
    },
    isWalkShown(): boolean {
      return this.total > 1
    }
  }
}

function ending({ client }: MergeStorePorts): Ending & ThisType<MergeSelf> {
  return {
    async save(): Promise<void> {
      if (!this.canSave()) return
      const written = await client.saveMerge({ text: this.merged })
      if (written.ok) Object.assign(this, { isSaved: true, isOpen: false })
      else this.error = 'write-failed'
    },
    async close(): Promise<void> {
      this.isOpen = false
      if (!this.isSaved) await client.cancelMerge({})
    },
    dismiss(): void {
      Object.assign(this, { isSaved: true, isOpen: false })
    }
  }
}

// The merge on screen. With no markers left in the result there is nothing
// for a parser to count, so what is resolved is state and not re-read from
// the text.
export function createMergeStore(ports: MergeStorePorts): MergeStoreDefinition {
  return defineStore('merge', {
    state: (): MergeState => ({
      isOpen: false,
      fileName: '',
      position: 1,
      total: 1,
      oursName: '',
      theirsName: '',
      merged: '',
      regionSpans: [],
      ours: '',
      theirs: '',
      ancestor: null,
      regions: [],
      error: '',
      hasMixedEndings: false,
      isSaved: false,
      at: 0
    }),
    actions: { ...working(), ...ending(ports) }
  })
}
