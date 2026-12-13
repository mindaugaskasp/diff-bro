import { t } from '../../../Shared/Ui/Locale/t'
import { refusalKey } from '../Domain/Sealing/refusalKey'
import { recipientPrints } from './recipientPrints'
import type { Self, ShareActions, SharingStorePorts } from './SharingStore'
import type { SealOutcome } from './StorePorts'

type Opening = Pick<ShareActions, 'shareCurrent' | 'shareEntry' | 'beginDraft' | 'shareSnippet'> &
  Pick<ShareActions, 'dismiss' | 'closeSendFailure'>
type Sealing = Pick<ShareActions, 'shareTo' | 'createFileAfterFailure'>

function opening({ desk }: SharingStorePorts): Opening & ThisType<Self> {
  return {
    shareCurrent(): void {
      if (!desk.canSave()) {
        desk.showNotice(t('shareNotices.nothingToShareYetLoad'))
        return
      }
      this.isSavingToShare = true
      desk.openSaveDialog()
    },
    // One file, sealed for everyone picked. With no trusted keys yet, the
    // dialog walks through the setup.
    shareEntry(id): void {
      this.entryId = id
    },
    // The save step captured this instead of saving it.
    beginDraft(draft): void {
      this.draft = draft
    },
    shareSnippet(snippet): void {
      this.snippet = snippet
    },
    dismiss(): void {
      Object.assign(this, { entryId: null, draft: null, snippet: null })
    },
    closeSendFailure(): void {
      this.sendFailure = null
    }
  }
}

// The file goes out either way; only the sender's own copy can fail after
// it, and saying so is the difference between "shared" and "shared, and you
// have no copy of what you sent".
function writtenNotice(written: Extract<SealOutcome, { kind: 'written' }>): string {
  const key = written.hasLocalCopy
    ? 'shareNotices.sealedWritten'
    : 'shareNotices.sealedWrittenNoCopy'
  return t(key, { to: written.to, path: written.path })
}

// Says what sealing came to; a closed dialog says nothing.
function sayOutcome({ desk }: SharingStorePorts, sealed: SealOutcome): void {
  if (sealed.kind === 'refused') {
    desk.showNotice(t(refusalKey(sealed.code, 'shareErrors.sharingFailed')))
  }
  if (sealed.kind === 'written') desk.showNotice(writtenNotice(sealed))
}

function sealing(ports: SharingStorePorts): Sealing & ThisType<Self> {
  const { desk, vault } = ports
  return {
    async shareTo(fingerprints): Promise<void> {
      const prints = recipientPrints(fingerprints)
      if (prints.length === 0) return
      const { draft, entryId } = this
      Object.assign(this, { draft: null, entryId: null })
      const sealed = draft
        ? await vault.shareDraft(draft, prints)
        : await vault.share(entryId, prints)
      const isDraftSaved = draft !== null && sealed.kind === 'written' && sealed.hasLocalCopy
      if (isDraftSaved) desk.markSaved()
      sayOutcome(ports, sealed)
    },
    async createFileAfterFailure(): Promise<void> {
      const failure = this.sendFailure
      if (!failure) return
      Object.assign(this, { sendFailure: null, draft: failure.draft, entryId: failure.entryId })
      await this.shareTo(failure.fingerprints)
    }
  }
}

export function shareActions(ports: SharingStorePorts): Opening & Sealing & ThisType<Self> {
  return { ...opening(ports), ...sealing(ports) }
}
