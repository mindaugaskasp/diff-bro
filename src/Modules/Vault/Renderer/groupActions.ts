import { orderedRows } from '../../../Shared/Ui/Row/orderedRows'
import { isLive } from '../Domain/isLive'
import type { SavedDiff } from '../Domain/SavedDiff'
import { savedDiffsFrom } from '../Domain/savedDiffsFrom'
import { untitledDiff } from './untitledDiff'
import type { GroupActions, Self, VaultStorePorts } from './VaultStore'

type Readers = Pick<
  GroupActions,
  | 'activeDiffs'
  | 'receivedDiffs'
  | 'favoritesOwn'
  | 'ownActive'
  | 'importedFavorites'
  | 'importedOthers'
>
type Clock = Pick<GroupActions, 'sharedWith' | 'persist' | 'reload' | 'tick'>

const starredFirst = (first: SavedDiff, second: SavedDiff): number =>
  Number(second.favorite) - Number(first.favorite)
// The active list is already in the order a group has always been shown in.
const asShown = (): number => 0
const isReceived = (diff: SavedDiff): boolean => Boolean(diff.from)

function groupOf(store: Self, hasSender: boolean, isStarred: boolean): SavedDiff[] {
  const members = store.activeDiffs().filter((diff) => isReceived(diff) === hasSender)
  return orderedRows(
    members.filter((diff) => (isStarred ? diff.favorite : !diff.favorite)),
    asShown
  )
}

function readers(): Readers & ThisType<Self> {
  return {
    activeDiffs(): SavedDiff[] {
      return this.entries.filter((diff) => isLive(diff, this.now)).toSorted(starredFirst)
    },
    receivedDiffs(): SavedDiff[] {
      return this.activeDiffs().filter(isReceived)
    },
    favoritesOwn(): SavedDiff[] {
      return groupOf(this, false, true)
    },
    ownActive(): SavedDiff[] {
      return groupOf(this, false, false)
    },
    importedFavorites(): SavedDiff[] {
      return groupOf(this, true, true)
    },
    importedOthers(): SavedDiff[] {
      return groupOf(this, true, false)
    }
  }
}

function clock({ persistence }: VaultStorePorts): Clock & ThisType<Self> {
  return {
    // Asked before a trusted key is removed: what did I send this person.
    sharedWith(fingerprint): { id: string; name: string; at: number }[] {
      const sent = this.entries.flatMap(({ id, name, sharedTo }) =>
        sharedTo
          .filter((record) => record.fp === fingerprint)
          .map((record) => ({ id, name, at: record.at }))
      )
      return sent.toSorted((first, second) => second.at - first.at)
    },
    persist(): void {
      persistence.persist('vault', { entries: this.entries })
    },
    // Another window may have saved, or let expire, since this one last read.
    reload(): void {
      this.entries = savedDiffsFrom(persistence.restore('vault'), untitledDiff())
      this.now = Date.now()
    },
    // The lists read `now`, so it moves only when something left them.
    tick(): void {
      const now = Date.now()
      const live = this.entries.filter((diff) => isLive(diff, now))
      if (live.length === this.entries.length) return
      this.now = now
      this.entries = live
      this.persist()
    }
  }
}

export function groupActions(ports: VaultStorePorts): GroupActions & ThisType<Self> {
  return { ...readers(), ...clock(ports) }
}
