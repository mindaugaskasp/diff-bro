import { KEPT_AS } from './keptAs'
import { keptLibrary } from './keptLibrary'
import type { DeskActions, SnippetSelf, SnippetStorePorts } from './SnippetStore'

type Keeping = Pick<DeskActions, 'persist' | 'reload' | 'openFromLauncher' | 'startNewSnippetFrom'>
type Confirming = Pick<DeskActions, 'requestDelete' | 'confirmDelete' | 'cancelDelete'> &
  Pick<DeskActions, 'askFill' | 'closeFill' | 'askExport'>

function keeping(ports: SnippetStorePorts): Keeping & ThisType<SnippetSelf> {
  return {
    persist(): void {
      ports.persistence.persist(KEPT_AS, { tags: this.tags, entries: this.entries })
    },
    reload(): void {
      Object.assign(this, keptLibrary(ports))
    },
    // A snippet the launcher just saved is not in this window's store yet.
    openFromLauncher(id): void {
      if (!this.entries.some((entry) => entry.id === id)) this.reload()
      this.editingSnippet = { id }
    },
    // From a tool's "Add to Snippets": everything but the name.
    startNewSnippetFrom(content, language): void {
      this.editingSnippet = {
        id: null,
        initialContent: content,
        initialLanguage: language === '' ? 'auto' : language,
        initialTags: []
      }
    }
  }
}

function confirming(): Confirming & ThisType<SnippetSelf> {
  return {
    requestDelete(type, id, name): void {
      this.pendingDelete = { type, id, name }
    },
    confirmDelete(shouldDeleteEntries = false): void {
      const pending = this.pendingDelete
      this.pendingDelete = null
      if (pending?.type === 'tag') this.deleteTag(pending.id, shouldDeleteEntries)
      else if (pending) this.remove(pending.id)
    },
    cancelDelete(): void {
      this.pendingDelete = null
    },
    askExport(pending): void {
      this.pendingExport = pending
    },
    askFill(pending): void {
      this.pendingFill = pending
    },
    closeFill(): void {
      this.pendingFill = null
    }
  }
}

export function deskActions(ports: SnippetStorePorts): DeskActions & ThisType<SnippetSelf> {
  return { ...keeping(ports), ...confirming() }
}
