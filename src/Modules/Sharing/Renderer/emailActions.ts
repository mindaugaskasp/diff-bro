import { t } from '../../../Shared/Ui/Locale/t'
import { recipientPrints } from './recipientPrints'
import type { Fields, Self, ShareActions, SharingStorePorts } from './SharingStore'

type Emailing = Pick<ShareActions, 'emailTo'>

interface Waiting {
  readonly draft: Fields | null
  readonly entryId: string | null
}

// What is sealed, and what runs once main has written the file.
interface Source {
  readonly entry: Fields
  readonly onSealed: () => Promise<unknown>
}

type SourceGiven<TFrom> = [SharingStorePorts, TFrom, readonly string[]]

// A draft's own copy is saved.
function draftSource(...[{ vault, desk }, draft, prints]: SourceGiven<Fields>): Source {
  const onSealed = async (): Promise<unknown> => {
    const twin = await vault.saveShareTwin(draft, prints)
    if (twin) desk.markSaved()
    return twin
  }
  return { entry: vault.draftEntry(draft), onSealed }
}

// A saved diff records who it went to.
async function savedSource(
  ...[{ vault }, entryId, prints]: SourceGiven<string>
): Promise<Source | null> {
  const entry = await vault.entryForShare(entryId)
  const onSealed = (): Promise<unknown> => {
    vault.recordShare(entryId, prints)
    return Promise.resolve(true)
  }
  return entry ? { entry, onSealed } : null
}

async function sourceOf(
  ...[ports, { draft, entryId }, prints]: SourceGiven<Waiting>
): Promise<Source | null> {
  if (draft) return draftSource(ports, draft, prints)
  return entryId === null ? null : savedSource(ports, entryId, prints)
}

// From share to email and never back. Fingerprints go to main, which
// resolves the real addresses from the trust store: what is picked is only
// shown.
export function emailActions(ports: SharingStorePorts): Emailing & ThisType<Self> {
  return {
    async emailTo(fingerprints, picked = []): Promise<void> {
      const prints = recipientPrints(fingerprints)
      if (prints.length === 0) return
      const source = await sourceOf(ports, { draft: this.draft, entryId: this.entryId }, prints)
      if (!source) {
        ports.desk.showNotice(t('shareNotices.thatDiffCouldNotBe'))
        return
      }
      const shown = picked.map(({ fingerprint, label, email }) => ({ fingerprint, label, email }))
      const outcome = ports.mail.compose({
        entry: source.entry,
        recipientFps: prints,
        to: shown,
        onSealed: source.onSealed
      })
      if (outcome === 'opened') this.dismiss()
    }
  }
}
