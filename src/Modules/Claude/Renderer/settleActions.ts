import { proposedSides } from '../Domain/Proposal/proposedSides'
import { proposedSnippet } from '../Domain/Proposal/proposedSnippet'
import type { Opened, Self, SettleActions, Verb, Waiting } from './ClaudeStore'
import { undoActions } from './undoActions'
import type { ClaudeStorePorts } from './ClaudeStorePorts'
import type { Desk } from './Desk'
import type { Settled } from './Settled'

type Accepts = Pick<SettleActions, 'keepProposal' | 'accept' | 'settleAccepted' | 'acceptSelected'>
type Discards = Pick<SettleActions, 'discard' | 'discardSelected' | 'discardAll' | 'discardMany'>

function savedIdOf(desk: Desk, { kind, body }: Opened): Promise<string | null> {
  return kind === 'snippet'
    ? desk.keepSnippet(proposedSnippet(body))
    : desk.keepComparison(proposedSides(body).leftName, proposedSides(body))
}

const namedOf = ({ id, name }: Waiting): Settled => ({ id, name })

function settleAny(store: Self, settled: readonly Settled[], verb: Verb): void {
  const [first, ...rest] = settled
  if (first !== undefined) store.settle([first, ...rest], verb)
}

function accepts(desk: Desk): Accepts & ThisType<Self> {
  return {
    // Null when the proposal is gone, or the library could not keep it.
    async keepProposal(id): Promise<Settled | null> {
      const proposal = await this.readProposal(id)
      const savedId = proposal && (await savedIdOf(desk, proposal))
      if (!proposal || savedId === null) return null
      return { id, kind: proposal.kind, name: proposal.name, savedId }
    },
    async accept(id): Promise<void> {
      const kept = await this.keepProposal(id)
      if (kept) this.settle([kept], 'accepted')
    },
    settleAccepted(id, savedId): void {
      const waiting = this.inbox.find((found) => found.id === id)
      const kept = { id, kind: waiting?.kind ?? 'snippet', name: waiting?.name ?? '', savedId }
      this.settle([kept], 'accepted')
    },
    async acceptSelected(): Promise<void> {
      const ids = this.selectedIds
      this.selectedIds = []
      const kept: Settled[] = []
      for (const id of ids) {
        const settled = await this.keepProposal(id)
        if (settled) kept.push(settled)
      }
      settleAny(this, kept, 'accepted')
    }
  }
}

function discards(): Discards & ThisType<Self> {
  return {
    discard(id): void {
      const waiting = this.inbox.find((found) => found.id === id)
      this.settle([{ id, name: waiting?.name ?? '' }], 'discarded')
    },
    discardSelected(): void {
      const chosen = this.pendingProposals().filter(({ id }) => this.selectedIds.includes(id))
      this.discardMany(chosen)
    },
    discardAll(kind): void {
      this.discardMany(this.pendingProposals().filter((waiting) => waiting.kind === kind))
    },
    discardMany(waiting): void {
      this.selectedIds = []
      settleAny(this, waiting.map(namedOf), 'discarded')
    }
  }
}

export function settleActions(ports: ClaudeStorePorts): SettleActions & ThisType<Self> {
  return { ...accepts(ports.desk), ...discards(), ...undoActions(ports) }
}
