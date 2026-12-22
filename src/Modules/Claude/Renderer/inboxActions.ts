import { unwrap } from '../../../Shared/Kernel/unwrap'
import { proposedSides } from '../Domain/Proposal/proposedSides'
import { proposedSnippet } from '../Domain/Proposal/proposedSnippet'
import type { InboxActions, Opened, Self, Waiting } from './ClaudeStore'
import type { ClaudeStorePorts } from './ClaudeStorePorts'
import type { Desk } from './Desk'

type Readers = Pick<
  InboxActions,
  | 'pendingProposals'
  | 'snippetProposals'
  | 'diffProposals'
  | 'toggleSelected'
  | 'clearSelected'
  | 'stopReviewing'
>
type Loaders = Pick<InboxActions, 'loadInbox' | 'readProposal' | 'open'>

// Reviewing saves nothing: the proposal opens as an unsaved document.
function openedTab(desk: Desk, { kind, name, body }: Opened): string | null {
  if (kind !== 'snippet') return desk.openComparison(proposedSides(body), name)
  const { language = 'auto', tags = [], ...snippet } = proposedSnippet(body)
  return desk.openSnippetDraft({ ...snippet, language, tags }, name)
}

function readers(): Readers & ThisType<Self> {
  return {
    pendingProposals(): Waiting[] {
      return this.inbox.filter((waiting) => !this.hiddenIds.includes(waiting.id))
    },
    snippetProposals(): Waiting[] {
      return this.pendingProposals().filter((waiting) => waiting.kind === 'snippet')
    },
    diffProposals(): Waiting[] {
      return this.pendingProposals().filter((waiting) => waiting.kind === 'comparison')
    },
    toggleSelected(id): void {
      const others = this.selectedIds.filter((selectedId) => selectedId !== id)
      this.selectedIds = this.selectedIds.includes(id) ? others : [...this.selectedIds, id]
    },
    clearSelected(): void {
      this.selectedIds = []
    },
    stopReviewing(tabId): void {
      const others = Object.entries(this.reviewing).filter(([id]) => id !== tabId)
      this.reviewing = Object.fromEntries(others)
    }
  }
}

function loaders({ client, desk, onInboxChanged }: ClaudeStorePorts): Loaders & ThisType<Self> {
  return {
    async loadInbox(): Promise<void> {
      if (!this.isWatching) {
        this.isWatching = true
        onInboxChanged(() => this.loadInbox())
      }
      this.inbox = unwrap(await client.inboxList({}))
    },
    // A proposal that is gone means the inbox moved on, so it is read again.
    async readProposal(id): Promise<Opened | null> {
      const proposal = unwrap(await client.inboxRead({ id }))
      if (!proposal) await this.loadInbox()
      return proposal
    },
    async open(id): Promise<void> {
      const proposal = await this.readProposal(id)
      const tabId = proposal && openedTab(desk, proposal)
      if (tabId !== null) this.reviewing = { ...this.reviewing, [tabId]: id }
    }
  }
}

export function inboxActions(ports: ClaudeStorePorts): InboxActions & ThisType<Self> {
  return { ...readers(), ...loaders(ports) }
}
