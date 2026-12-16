import { toRaw } from 'vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { keyNameNotice } from '../Domain/KeyName/keyNameNotice'
import { groupedFingerprint } from '../Domain/PublicKey/groupedFingerprint'
import type { KeyActions, PendingKey, Self, SharingStorePorts } from './SharingStore'

type Offering = Pick<KeyActions, 'receiveDroppedKey' | 'pasteKey' | 'addKey'>
type Confirming = Pick<KeyActions, 'confirmKey' | 'cancelKey'>
type Client = SharingStorePorts['client']
type Offered = Awaited<ReturnType<Client['pickKeyFile']>>
type Trusted = Awaited<ReturnType<Client['trustKey']>>

const TRUST_REFUSAL_KEYS = new Map([
  ['trust-store-unreadable', 'shareNotices.trustStoreUnreadable']
])

// Every way in ends in the same naming dialog: a key is never trusted
// without it.
function isOfferPending(store: Self, offered: Offered, source?: 'clipboard'): boolean {
  if (!offered.ok) return false
  const { key, fingerprint, defaultLabel: label, vouchedBy } = offered.value
  const pending: PendingKey = { key, fingerprint, label, vouchedBy }
  Object.assign(store, { pendingKey: source ? { ...pending, source } : pending })
  return true
}

// Why a key was not offered: that it is this machine's own, what is wrong
// with its name, or the miss the way in names.
function sayRefusal(
  ...[store, { desk }, refusal, missKey]: [Self, SharingStorePorts, string, string]
): void {
  if (refusal === 'own-key') desk.showNotice(t('shareNotices.thatsYourOwnKey'))
  else if (keyNameNotice(refusal)) store.noticeKeyName(refusal)
  else desk.showNotice(t(missKey))
}

async function isClipboardOffered(store: Self, client: Client): Promise<boolean> {
  return isOfferPending(store, await client.peekClipboardKey({}), 'clipboard')
}

function offering(ports: SharingStorePorts): Offering & ThisType<Self> {
  const { client } = ports
  return {
    async receiveDroppedKey(path): Promise<void> {
      const offered = await client.readKeyFile({ path })
      if (isOfferPending(this, offered) || offered.ok) return
      sayRefusal(this, ports, offered.error, 'shareNotices.thatFileIsNotA2')
    },
    async pasteKey(): Promise<void> {
      const offered = await client.peekClipboardKey({})
      if (isOfferPending(this, offered, 'clipboard') || offered.ok) return
      sayRefusal(this, ports, offered.error, 'shareNotices.noKeyOnClipboard')
    },
    // A key copied out of a chat app is offered before the picker opens.
    // Every miss on the clipboard falls through unsaid: junk, nothing, or
    // this machine's own key, just copied to send.
    async addKey(isPeekSkipped): Promise<void> {
      if (isPeekSkipped !== true && (await isClipboardOffered(this, client))) return
      const picked = await client.pickKeyFile({})
      if (isOfferPending(this, picked) || picked.ok) return
      // A closed picker says nothing.
      if (picked.error === 'cancelled') return
      sayRefusal(this, ports, picked.error, 'shareNotices.thatFileIsNotA')
    }
  }
}

function confirming({ client, desk }: SharingStorePorts): Confirming & ThisType<Self> {
  return {
    async confirmKey(label): Promise<void> {
      const pending = this.pendingKey
      if (!pending) return
      // The pending key is live state, and a channel refuses a proxy.
      const asked = client.trustKey({ key: toRaw(pending.key), label })
      const answer = await asked.catch((): Trusted => ({ ok: false, error: 'ipc' }))
      // Cleared only after the write, or the list is read before the key lands.
      this.pendingKey = null
      if (!answer.ok) {
        if (keyNameNotice(answer.error)) this.noticeKeyName(answer.error)
        else
          desk.showNotice(
            t(TRUST_REFUSAL_KEYS.get(answer.error) ?? 'shareNotices.couldNotAddThatKey')
          )
        return
      }
      const { label: name, fingerprint } = answer.value
      desk.showNotice(
        t('shareNotices.nowTrusting', { label: name, fingerprint: groupedFingerprint(fingerprint) })
      )
      this.lastAdded = fingerprint
      this.openKeysPanel()
    },
    cancelKey(): void {
      this.pendingKey = null
    }
  }
}

export function offerActions(ports: SharingStorePorts): Offering & Confirming & ThisType<Self> {
  return { ...offering(ports), ...confirming(ports) }
}
