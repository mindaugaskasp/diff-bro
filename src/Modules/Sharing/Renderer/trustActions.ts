import type { Self, SharingStorePorts, TrustActions } from './SharingStore'

type Listing = Pick<TrustActions, 'refreshTrusted' | 'openKeysPanel' | 'renameTrusted'> &
  Pick<TrustActions, 'keepEmail' | 'removePending'>
type OwnKey = Pick<TrustActions, 'ownKey' | 'retiredCount' | 'rotateKey' | 'destroyRetired'>

function listing({ client, desk }: SharingStorePorts): Listing & ThisType<Self> {
  return {
    async refreshTrusted(): Promise<void> {
      const answer = await client.trustedKeys({})
      this.trusted = answer.ok ? answer.value : []
    },
    openKeysPanel(): void {
      desk.openKeysPanel()
      void this.refreshTrusted()
    },
    async renameTrusted(fingerprint, label): Promise<void> {
      const answer = await client.renameTrusted({ fingerprint, label })
      if (!answer.ok) this.noticeKeyName(answer.error)
      await this.refreshTrusted()
    },
    async keepEmail(fingerprint, email): Promise<void> {
      const answer = await client.keepTrustedEmail({ fingerprint, email })
      if (!answer.ok && answer.error === 'bad-email') this.noticeBadEmail()
      await this.refreshTrusted()
    },
    async removePending(): Promise<void> {
      const pending = this.pendingRemoval
      if (pending) {
        if (this.lastAdded === pending.fingerprint) this.lastAdded = null
        await client.removeTrusted({ fingerprint: pending.fingerprint })
      }
      this.pendingRemoval = null
    }
  }
}

function ownKey({ client }: SharingStorePorts): OwnKey {
  return {
    // Asking for the fingerprint makes this machine's keypairs on first use.
    ownKey: async (): Promise<{ fingerprint: string; label: string }> => {
      const fingerprint = await client.ownFingerprint({})
      const label = await client.ownKeyLabel({})
      return {
        fingerprint: fingerprint.ok ? (fingerprint.value ?? '') : '',
        label: label.ok ? label.value : ''
      }
    },
    retiredCount: async (): Promise<number> => {
      const answer = await client.retiredKeyCount({})
      return answer.ok ? answer.value : 0
    },
    rotateKey: async (): Promise<string | null> => {
      const answer = await client.rotateKey({})
      return answer.ok ? answer.value.fingerprint : null
    },
    destroyRetired: async (): Promise<void> => {
      await client.destroyRetiredKeys({})
    }
  }
}

export function trustActions(ports: SharingStorePorts): Listing & OwnKey & ThisType<Self> {
  return { ...listing(ports), ...ownKey(ports) }
}
