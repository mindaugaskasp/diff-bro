import { type ComputedRef, computed } from 'vue'
import { EXAMPLE_TAG } from '../../../Modules/Snippets/renderer'
import { tabTitle } from '../../../Modules/Tabs/renderer'
import { t } from '../../../Shared/Ui/Locale/t'
import { DEFAULT_TTL_HOURS } from '../Sharing/sharingViews'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useTabsStore } from '../Tabs/useTabsStore'
import { useVaultStore } from './useVaultStore'

type Saved = ReturnType<ReturnType<typeof useVaultStore>['ownActive']>[number]

interface SaveDraft {
  readonly name: string
  // Null keeps the diff until it is deleted.
  readonly ttlHours: number | null
  readonly snapshot: object
  readonly tags?: readonly string[]
}

interface Opening {
  readonly name: string
  readonly ['secure']: boolean
  readonly ttl: number
  readonly tags: string[]
}

// Unnamed, a comparison is saved under what its tab already calls it.
const derivedName = (comparison: ReturnType<typeof useDiffStore>): string =>
  comparison.mode === 'paste'
    ? t('saveDiffDialog.pastedName', {
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      })
    : tabTitle(useTabsStore().liveDocument.snapshot)

type Tab = ReturnType<typeof useTabsStore>['activeTab']

const nameOf = (tab: Tab): string => {
  const title = tab?.customTitle
  return title === undefined || title === '' ? derivedName(useDiffStore()) : title
}

const tagsOf = (tab: Tab): string[] => [
  ...(tab?.suggestedTags ?? []),
  ...(tab?.sample === true ? [EXAMPLE_TAG] : [])
]

// An update offers the diff's own name, tags and expiry back, so saving
// again never resets a kept diff to an hour.
function openingOf(entry: Saved | null): Opening {
  if (entry) {
    return {
      name: entry.name,
      secure: entry.expiresAt !== null,
      ttl: DEFAULT_TTL_HOURS,
      tags: [...entry.tags]
    }
  }
  const tab = useTabsStore().activeTab
  return {
    name: nameOf(tab),
    secure: tab?.sample !== true,
    ttl: DEFAULT_TTL_HOURS,
    tags: tagsOf(tab)
  }
}

// Where a save lands. A tab and the diff it was opened from are the same
// comparison, so an edited one is written over rather than stacked beside
// its original; a diff someone else signed is theirs, and editing it makes
// one of your own.
export function useSaveDiffTarget(): {
  entry: ComputedRef<Saved | null>
  isUpdate: ComputedRef<boolean>
  initial: () => Opening
  commit: (draft: SaveDraft) => Promise<string | null>
} {
  const vault = useVaultStore()
  const tabs = useTabsStore()
  const entry = computed(() => {
    const id = tabs.activeTab?.entryId
    return id ? (vault.entries.find((saved) => saved.id === id && !saved.from) ?? null) : null
  })
  const initial = (): Opening => openingOf(entry.value)
  const commit = async ({
    name,
    ttlHours,
    snapshot,
    tags = []
  }: SaveDraft): Promise<string | null> =>
    entry.value
      ? vault.update(entry.value.id, { name, ttlHours, payload: snapshot, tags })
      : vault.save(name, ttlHours, snapshot, tags)
  return { entry, isUpdate: computed(() => entry.value !== null), initial, commit }
}
