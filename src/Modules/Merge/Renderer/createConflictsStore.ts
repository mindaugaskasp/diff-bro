import { defineStore } from 'pinia'
import type {
  ConflictsActions,
  ConflictsSelf,
  ConflictsState,
  ConflictsStoreDefinition,
  ConflictsStorePorts,
  OpenedRow,
  Row
} from './ConflictsStore'

type Showing = Pick<ConflictsActions, 'begin' | 'select' | 'reveal' | 'show' | 'hide'> &
  Pick<ConflictsActions, 'dismiss' | 'markDone'>
type Reading = Pick<ConflictsActions, 'remaining' | 'doneCount' | 'isWalk' | 'current'>
type Asking = Pick<ConflictsActions, 'end' | 'refresh' | 'take' | 'openRow'>

const fieldOf = (shown: unknown, name: string): unknown => Reflect.get(Object(shown), name)

const isRow = (row: unknown): row is Row => typeof row === 'object' && row !== null

function rowsOf(shown: unknown): Row[] {
  const rows: unknown = fieldOf(shown, 'conflicts')
  return Array.isArray(rows) ? rows.filter(isRow) : []
}

function showing(): Showing & ThisType<ConflictsSelf> {
  return {
    begin(shown): void {
      const index = Math.max(0, Number(fieldOf(shown, 'at')) || 0)
      Object.assign(this, { rows: rowsOf(shown), at: index, isLive: true, error: '' })
      this.reveal()
    },
    select(index): void {
      if (index >= 0 && index < this.rows.length) this.at = index
    },
    reveal(): void {
      if (this.isWalk() && !this.isDismissed) this.isOpen = true
    },
    show(): void {
      this.isDismissed = false
      this.reveal()
    },
    hide(): void {
      this.isOpen = false
    },
    dismiss(): void {
      Object.assign(this, { isOpen: false, isDismissed: true })
    },
    markDone(index): void {
      this.rows = this.rows.map((row, place) =>
        place === index ? { ...row, state: 'done', tally: 0 } : row
      )
    }
  }
}

function reading(): Reading & ThisType<ConflictsSelf> {
  return {
    remaining(): number {
      return this.rows.filter((row) => row.state !== 'done').length
    },
    doneCount(): number {
      return this.rows.filter((row) => row.state === 'done').length
    },
    isWalk(): boolean {
      return this.rows.length > 1
    },
    current(): Row | null {
      return this.rows[this.at] ?? null
    }
  }
}

type Taken = Awaited<ReturnType<ConflictsStorePorts['client']['takeConflictSide']>>

// A row that is gone says so; any other refusal is a take that failed.
function takeError(taken: Taken): ConflictsState['error'] {
  if (taken.ok) return ''
  return taken.error === 'gone' ? 'gone' : 'take-failed'
}

function asking({ client }: ConflictsStorePorts): Asking & ThisType<ConflictsSelf> {
  return {
    async end(): Promise<void> {
      Object.assign(this, { isOpen: false, isLive: false, isDismissed: false, rows: [] })
      await client.endMergeWalk({})
    },
    async refresh(): Promise<void> {
      const listed = await client.conflictRows({})
      if (listed.ok) this.rows = listed.value
    },
    async take(index, side): Promise<void> {
      if (this.isBusy) return
      this.isBusy = true
      const taken = await client.takeConflictSide({ index, side })
      Object.assign(this, {
        isBusy: false,
        error: takeError(taken),
        isViewFileAnswered: taken.ok && taken.value.isCurrent
      })
      await this.refresh()
    },
    async openRow(index): Promise<OpenedRow | null> {
      const opened = await client.openConflict({ index })
      this.error = opened.ok ? '' : 'blocked'
      return opened.ok ? opened.value : null
    }
  }
}

// The files git still calls conflicted, and which of them this run has
// answered. Rows come from main and carry no path.
export function createConflictsStore(ports: ConflictsStorePorts): ConflictsStoreDefinition {
  return defineStore('conflicts', {
    state: (): ConflictsState => ({
      rows: [],
      at: 0,
      isOpen: false,
      isLive: false,
      isDismissed: false,
      isBusy: false,
      isViewFileAnswered: false,
      error: ''
    }),
    actions: { ...showing(), ...reading(), ...asking(ports) }
  })
}
