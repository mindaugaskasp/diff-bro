import type { Self, SettleActions } from './ClaudeStore'
import { UNDO_MS } from './undoMs'
import type { ClaudeStorePorts } from './ClaudeStorePorts'
import type { Desk } from './Desk'
import type { Settled } from './Settled'

type UndoActions = Pick<SettleActions, 'settle' | 'finalize' | 'undo'>

// A discard kept nothing, so there is nothing of it to take back.
function forget(desk: Desk, { kind, savedId }: Settled): void {
  if (savedId === undefined) return
  if (kind === 'snippet') desk.forgetSnippet(savedId)
  else desk.forgetComparison(savedId)
}

// Only the latest act can be undone: a new one finishes the one before. Until
// then the proposal is off the screen but still in the inbox.
export function undoActions({ client, desk }: ClaudeStorePorts): UndoActions & ThisType<Self> {
  let undoTimer: ReturnType<typeof setTimeout> | undefined
  return {
    settle(proposals, verb): void {
      if (this.undoable) void this.finalize()
      const ids = proposals.map(({ id }) => id)
      this.hiddenIds = [...new Set([...this.hiddenIds, ...ids])]
      this.undoable = { verb, count: proposals.length, name: proposals[0].name, proposals }
      undoTimer = setTimeout(() => void this.finalize(), UNDO_MS)
    },
    async finalize(): Promise<void> {
      const { undoable } = this
      clearTimeout(undoTimer)
      this.undoable = null
      const ids = (undoable?.proposals ?? []).map(({ id }) => id)
      this.inbox = this.inbox.filter(({ id }) => !ids.includes(id))
      this.hiddenIds = this.hiddenIds.filter((id) => !ids.includes(id))
      for (const id of ids) await client.inboxDiscard({ id })
    },
    undo(): void {
      const { undoable } = this
      clearTimeout(undoTimer)
      this.undoable = null
      for (const settled of undoable?.proposals ?? []) forget(desk, settled)
      const ids = (undoable?.proposals ?? []).map(({ id }) => id)
      this.hiddenIds = this.hiddenIds.filter((id) => !ids.includes(id))
    }
  }
}
