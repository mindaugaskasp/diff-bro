import type { BundleActions, Kept, Self } from './VaultStore'
import type { Fields } from './Fields'

type KeptDiff = Awaited<ReturnType<BundleActions['fullBundle']>>['diffs'][number]

const isRecord = (given: unknown): given is Fields => typeof given === 'object' && given !== null

// The bundle came off disk: a diff that is not the shape it claims is
// skipped, not trusted.
function arrivalsIn(bundle: unknown): Kept[] {
  const diffs: unknown = isRecord(bundle) ? bundle['diffs'] : null
  const claimed = Array.isArray(diffs) ? diffs.filter(isRecord) : []
  return claimed
    .filter((diff) => isRecord(diff['payload']))
    .map(({ name, payload, tags }) => ({
      name: typeof name === 'string' ? name : '',
      payload,
      tags: Array.isArray(tags) ? tags.filter((tag) => typeof tag === 'string') : [],
      createdAt: Date.now(),
      expiresAt: null,
      from: null,
      isMarked: false
    }))
}

// A passphrase-sealed backup carries every kept diff opened. The vault key
// never travels: the caller seals this again, and a restore seals each diff
// under this vault's own key. It crosses IPC, which cannot clone a reactive array.
export function bundleActions(): BundleActions & ThisType<Self> {
  return {
    // Timed diffs are left out: the reader asked them to die, and a restore
    // would undo that.
    async fullBundle(): Promise<{ diffs: KeptDiff[] }> {
      const diffs: KeptDiff[] = []
      for (const { id, name, tags } of this.entries.filter((diff) => diff.expiresAt === null)) {
        const payload = await this.load(id)
        if (payload !== null) diffs.push({ name, payload, tags: [...tags] })
      }
      return { diffs }
    },
    async restoreBundle(bundle): Promise<void> {
      for (const arrival of arrivalsIn(bundle)) await this.keep(arrival)
    }
  }
}
