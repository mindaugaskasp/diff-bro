import { t } from '../../../Shared/Ui/Locale/t'
import { recipientPrints } from './recipientPrints'
import type { Fields, Self, ShareActions, SharingStorePorts } from './SharingStore'

type Emailing = Pick<ShareActions, 'emailTo'>

interface Waiting {
  readonly draft: Fields | null
  readonly entryId: string | null
}

async function entryOf(
  { vault }: SharingStorePorts,
  { draft, entryId }: Waiting
): Promise<Fields | null> {
  if (draft) return vault.draftEntry(draft)
  return entryId === null ? null : vault.entryForShare(entryId)
}

// What runs once main has written the file: a draft's own copy is saved, and
// a saved diff records who it went to.
function sealedHook(
  ...[{ vault, desk }, { draft, entryId }, prints]: [SharingStorePorts, Waiting, readonly string[]]
): () => Promise<unknown> {
  return async () => {
    if (draft) {
      const twin = await vault.saveShareTwin(draft, prints)
      if (twin) desk.markSaved()
      return twin
    }
    if (entryId !== null) vault.recordShare(entryId, prints)
    return true
  }
}

// From share to email and never back. Fingerprints go to main, which
// resolves the real addresses from the trust store: what is picked is only
// shown.
export function emailActions(ports: SharingStorePorts): Emailing & ThisType<Self> {
  return {
    async emailTo(fingerprints, picked = []): Promise<void> {
      const prints = recipientPrints(fingerprints)
      if (prints.length === 0) return
      const waiting = { draft: this.draft, entryId: this.entryId }
      const entry = await entryOf(ports, waiting)
      if (!entry) {
        ports.desk.showNotice(t('shareNotices.thatDiffCouldNotBe'))
        return
      }
      const shown = picked.map(({ fingerprint, label, email }) => ({ fingerprint, label, email }))
      const composing = { entry, recipientFps: prints, to: shown }
      const outcome = ports.mail.compose({
        ...composing,
        onSealed: sealedHook(ports, waiting, prints)
      })
      if (outcome === 'opened') this.dismiss()
    }
  }
}
