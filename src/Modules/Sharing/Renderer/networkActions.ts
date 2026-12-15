import { toRaw } from 'vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { recipientPrints } from './recipientPrints'
import type { Fields, Self, SendFailure, ShareActions, SharingStorePorts } from './SharingStore'

type Sending = Pick<ShareActions, 'sendTo'>
type Request = { snippet: Fields } | { diff: unknown } | null

// A snippet goes as it is; a diff as a plain copy of what the vault makes
// ready. Null when nothing is waiting or the diff cannot be read.
async function requestOf({ vault }: SharingStorePorts, store: Self): Promise<Request> {
  if (store.snippet) return { snippet: { ...toRaw(store.snippet) } }
  const { draft, entryId } = store
  const entry = draft ? vault.draftEntry(draft) : null
  const sealable = entry ?? (entryId === null ? null : await vault.entryForShare(entryId))
  return sealable ? { diff: JSON.parse(JSON.stringify(sealable)) } : null
}

// Who was missed and what was being sent, so a file can be made instead.
function failureOf(...[store, names, prints]: [Self, string[], string[]]): SendFailure {
  const { snippet, draft, entryId } = store
  return { names, fingerprints: prints, isSnippet: snippet !== null, draft, entryId }
}

export function networkActions(ports: SharingStorePorts): Sending & ThisType<Self> {
  const { network, desk } = ports
  return {
    async sendTo(fingerprints): Promise<void> {
      const prints = recipientPrints(fingerprints)
      const request = prints.length > 0 ? await requestOf(ports, this) : null
      if (!request) return
      this.isSending = true
      const answer = await network.send({ ...request, fps: prints })
      this.isSending = false
      if (!answer.ok) {
        desk.showNotice(t('lan.share.failed'))
        return
      }
      const { sent, failed } = answer.value
      const names = failed.map((missed) => missed.name)
      if (names.length > 0) this.sendFailure = failureOf(this, names, prints)
      if (sent.length > 0) desk.showNotice(t('lan.share.sent', { names: sent.join(', ') }))
      this.dismiss()
    }
  }
}
