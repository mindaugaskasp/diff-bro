import { type ComputedRef, type Ref, computed, ref, watch } from 'vue'
import { scopeOptions } from '../../Domain/Tag/scopeOptions'

interface Searching {
  readonly query: Ref<string>
  readonly scope: Ref<string>
  readonly tags: () => readonly string[]
}

type Pressed = Pick<KeyboardEvent, 'key' | 'preventDefault'>

export interface TagScopeSearch {
  readonly options: ComputedRef<string[]>
  readonly cursor: Ref<number>
  readonly pick: (path: string) => void
  readonly startHash: () => void
  readonly onKeydown: (pressed: Pressed) => void
}

type Listing = Pick<TagScopeSearch, 'options' | 'cursor' | 'pick'> & {
  readonly isHashMode: ComputedRef<boolean>
}

const put = (held: Ref<string>, text: string): void => {
  Object.assign(held, { value: text })
}

function useListing({ query, scope, tags }: Searching): Listing {
  const isHashMode = computed(() => query.value.startsWith('#'))
  const cursor = ref(0)
  const options = computed(() =>
    isHashMode.value ? scopeOptions(tags(), query.value.slice(1)) : []
  )
  watch(options, () => {
    cursor.value = 0
  })
  const pick = (path: string): void => {
    put(scope, path)
    put(query, '')
  }
  return { isHashMode, options, cursor, pick }
}

// What each key does to the scopes while they are shown.
function shownSteps(listing: Listing, query: Ref<string>): Map<string, () => void> {
  const { cursor, options, pick } = listing
  const point = (index: number): void => {
    cursor.value = Math.max(0, Math.min(index, options.value.length - 1))
  }
  const pickCurrent = (): void => {
    for (const path of options.value.slice(cursor.value, cursor.value + 1)) pick(path)
  }
  const leave = (): void => {
    put(query, '')
  }
  return new Map<string, () => void>([
    [
      'ArrowDown',
      (): void => {
        point(cursor.value + 1)
      }
    ],
    [
      'ArrowUp',
      (): void => {
        point(cursor.value - 1)
      }
    ],
    ['Enter', pickCurrent],
    ['Escape', leave]
  ])
}

// A key that does something here is kept from the box; any other is left.
function keydownOver(
  stepFor: (key: string) => (() => void) | undefined
): TagScopeSearch['onKeydown'] {
  return (pressed) => {
    const step = stepFor(pressed.key)
    if (!step) return
    pressed.preventDefault()
    step()
  }
}

// Backspace in an empty box takes the scope chip off.
const isScopeDropKey = (key: string, { query, scope }: Searching): boolean =>
  key === 'Backspace' && query.value === '' && scope.value !== ''

// The sidebar search's tag scopes: listed only while the query starts with #.
// Picking one turns it into a chip that keeps everything nested under it.
export function useTagScopeSearch(searching: Searching): TagScopeSearch {
  const { query, scope } = searching
  const listing = useListing(searching)
  const steps = shownSteps(listing, query)
  const dropScope = (): void => {
    put(scope, '')
  }
  const stepFor = (key: string): (() => void) | undefined => {
    const step = listing.isHashMode.value ? steps.get(key) : undefined
    if (step) return step
    return isScopeDropKey(key, searching) ? dropScope : undefined
  }
  const { options, cursor, pick } = listing
  return {
    options,
    cursor,
    pick,
    startHash: (): void => {
      put(query, '#')
    },
    onKeydown: keydownOver(stepFor)
  }
}
