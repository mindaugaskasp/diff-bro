// The one file that knows where the window's pure side of Sharing lives: the
// sealable shape of a diff, the wording of a refusal, finding a recipient,
// the picture of a fingerprint, and the three composables its dialogs stand
// on. The suites beside it are frozen through the conversion; only these
// bindings move.
import { vi } from 'vitest'
import { type Ref, nextTick, reactive, ref } from 'vue'
import { useRecipientPicker } from '../../../src/renderer/src/composables/useRecipientPicker.js'
import { useKeyName } from '../../../src/renderer/src/features/share/useKeyName.js'
import { useShareNetwork } from '../../../src/renderer/src/features/share/useShareNetwork.js'
import { identiconCells as legacyCells } from '../../../src/renderer/src/utils/identicon.js'
import {
  filterRecipients,
  sortRecipients
} from '../../../src/renderer/src/utils/recipientSearch.js'
import {
  DEFAULT_TTL_HOURS as LEGACY_DEFAULT_HOURS,
  MAX_KEEP_HOURS as LEGACY_MAX_HOURS,
  sealableFromDraft as legacyFromDraft,
  sealableFromEntry as legacyFromEntry,
  ttlSpan as legacySpan
} from '../../../src/renderer/src/utils/shareEntry.js'
import { errorMessage } from '../../../src/renderer/src/utils/shareErrors.js'
import { t } from '../../../src/Shared/Ui/t'

type Fields = Readonly<Record<string, unknown>>
// The legacy helpers are JavaScript: their inferred types are not their contract.
type Loose = (...given: readonly unknown[]) => unknown

const legacy = {
  span: legacySpan as Loose,
  fromEntry: legacyFromEntry as Loose,
  fromDraft: legacyFromDraft as Loose,
  message: errorMessage as Loose,
  inOrder: sortRecipients as Loose,
  filter: filterRecipients as Loose,
  cells: legacyCells as Loose,
  keyName: useKeyName as Loose,
  picker: useRecipientPicker as Loose,
  network: useShareNetwork as Loose
}

// ── the sealable shape of a diff ─────────────────────────────────────────────

export const DEFAULT_TTL_HOURS: number = LEGACY_DEFAULT_HOURS
export const MAX_KEEP_HOURS: number = LEGACY_MAX_HOURS

export interface Sealable {
  readonly name: string
  readonly createdAt: number
  readonly expiresAt: number
  readonly snapshot: unknown
  readonly tags: string[]
}

// How long a diff is kept, in milliseconds, for hours asked.
export function keepSpan(hours: unknown): number {
  return legacy.span(hours) as number
}

export function sealableFromEntry(entry: Fields, payload: unknown, now?: number): Sealable {
  const sealable =
    now === undefined ? legacy.fromEntry(entry, payload) : legacy.fromEntry(entry, payload, now)
  return sealable as Sealable
}

export function sealableFromDraft(draft: Fields, now?: number): Sealable {
  return (now === undefined ? legacy.fromDraft(draft) : legacy.fromDraft(draft, now)) as Sealable
}

// ── what a refusal says ──────────────────────────────────────────────────────

export const textOf = (key: string, named?: Fields): string => t(key, named)

// The wording for a refusal's code; an unknown code says the fallback.
export function refusalText(code: unknown, fallbackKey?: string): string {
  const said =
    fallbackKey === undefined ? legacy.message(code, t) : legacy.message(code, t, fallbackKey)
  return said as string
}

// ── finding a recipient ──────────────────────────────────────────────────────

export interface Recipient {
  readonly fingerprint: string
  readonly label?: unknown
  readonly email?: unknown
}

export function sortedRecipients(keys: unknown): Recipient[] {
  return legacy.inOrder(keys) as Recipient[]
}

export function foundRecipients(
  keys: unknown,
  search?: { query?: string; isEmailOnly?: boolean }
): Recipient[] {
  if (search === undefined) return legacy.filter(keys) as Recipient[]
  const { query, isEmailOnly } = search
  return legacy.filter(keys, {
    ...(query === undefined ? {} : { query }),
    ...(isEmailOnly === undefined ? {} : { withEmailOnly: isEmailOnly })
  }) as Recipient[]
}

// ── the picture of a fingerprint ─────────────────────────────────────────────

// Twenty-five cells, row by row: which are filled.
export function identiconCells(fingerprint: unknown): boolean[] {
  return legacy.cells(fingerprint) as boolean[]
}

// ── a key's name, as it is typed ─────────────────────────────────────────────

export interface NameHint {
  readonly problem: string | null
  readonly count: string
  readonly message: string
}

interface Clash {
  readonly trusted: readonly Fields[]
  readonly fingerprint?: string | null
}

function clashReaders(clash: Clash): Fields {
  const keys = (): readonly Fields[] => clash.trusted
  const own = (): string | null | undefined => clash.fingerprint
  return { ['trusted']: keys, ...(clash.fingerprint === undefined ? {} : { fingerprint: own }) }
}

export function nameHint(name: string, clash?: Clash): NameHint {
  const typed = ref(name)
  const hint = (
    clash === undefined ? legacy.keyName(typed) : legacy.keyName(typed, clashReaders(clash))
  ) as { problem: Ref<string | null>; count: Ref<string>; message: Ref<string> }
  return { problem: hint.problem.value, count: hint.count.value, message: hint.message.value }
}

// ── the recipient picker ─────────────────────────────────────────────────────

interface LegacyPicker {
  query: Ref<string>
  emailOnly: Ref<boolean>
  selected: Ref<string[]>
  activeIndex: Ref<number>
  visible: Ref<Recipient[]>
  picked: Ref<Recipient[]>
  total: Ref<number>
  isFiltered: Ref<boolean>
  canSubmit: Ref<boolean>
  everyPickedHasEmail: Ref<boolean>
  toggle(fingerprint: unknown): void
  setQuery(next: unknown): void
  setEmailOnly(next: unknown): void
  move(delta: number): void
  reconcile(prefer?: unknown): void
}

export interface PickerView {
  readonly query: string
  readonly isEmailOnly: boolean
  readonly selected: string[]
  readonly activeIndex: number
  readonly visible: string[]
  readonly picked: string[]
  readonly total: number
  readonly isFiltered: boolean
  readonly canSubmit: boolean
  readonly hasEveryEmail: boolean
}

export interface Picker {
  view(): PickerView
  // Replaces the trusted keys the picker draws from.
  show(recipients: readonly Recipient[] | null): void
  toggle(fingerprint: unknown): void
  search(query: unknown): void
  showEmailOnly(isEmailOnly: unknown): void
  move(delta: number): void
  reconcile(prefer?: unknown): void
  // Whether the key was consumed.
  isKeyConsumed(key: string, handlers?: { onSubmit?: () => void; onClose?: () => void }): boolean
}

const printsOf = (rows: readonly Recipient[]): string[] => rows.map((row) => row.fingerprint)

function pickerView(picker: LegacyPicker): PickerView {
  return {
    query: picker.query.value,
    isEmailOnly: picker.emailOnly.value,
    selected: [...picker.selected.value],
    activeIndex: picker.activeIndex.value,
    visible: printsOf(picker.visible.value),
    picked: printsOf(picker.picked.value),
    total: picker.total.value,
    isFiltered: picker.isFiltered.value,
    canSubmit: picker.canSubmit.value,
    hasEveryEmail: picker.everyPickedHasEmail.value
  }
}

export function openPicker(recipients: readonly Recipient[] | null, isEmailOnly?: boolean): Picker {
  const shown = ref(recipients)
  const picker = (
    isEmailOnly === undefined
      ? legacy.picker(shown)
      : legacy.picker(shown, { withEmailOnly: isEmailOnly })
  ) as LegacyPicker
  const pressKey = Reflect.get(picker, 'handleKey') as Loose
  return {
    view: () => pickerView(picker),
    show: (next): void => {
      shown.value = next
    },
    toggle: (fingerprint): void => {
      picker.toggle(fingerprint)
    },
    search: (query): void => {
      picker.setQuery(query)
    },
    showEmailOnly: (next): void => {
      picker.setEmailOnly(next)
    },
    move: (delta): void => {
      picker.move(delta)
    },
    reconcile: (prefer): void => {
      if (prefer === undefined) picker.reconcile()
      else picker.reconcile(prefer)
    },
    isKeyConsumed: (key, handlers) =>
      (handlers === undefined ? pressKey({ key }) : pressKey({ key }, handlers)) as boolean
  }
}

// ── who can be reached on the network ────────────────────────────────────────

// Sharing on the local network, as the dialog sees it.
export interface Lan {
  isEnabled: boolean
  isOnline: boolean
  reachable: string[]
}

const lan = reactive({
  isEnabled: true,
  isOnline: true,
  prints: new Set<string>(),
  reachable(): Set<string> {
    return this.prints
  }
})

vi.mock('../../../src/App/Renderer/useLanStore', () => ({ useLanStore: (): unknown => lan }))

export interface NetworkView {
  // Whether sending over the network is offered at all.
  readonly isOffered: boolean
  // Who can be reached, or null when the network is not offered.
  readonly reachable: string[] | null
  // The catalogue key of the note under the picker, or null.
  readonly noteKey: string | null
  readonly selected: string[]
}

export interface Network {
  view(): NetworkView
  // The network changes; what follows from it has settled when this resolves.
  change(next: Partial<Lan>): Promise<void>
  select(fingerprints: readonly string[]): Promise<void>
}

function putLan(next: Partial<Lan>): void {
  const { reachable, ...flags } = next
  Object.assign(lan, flags, reachable === undefined ? {} : { prints: new Set(reachable) })
}

export function openNetwork(
  network: Lan,
  dialog: { selected: readonly string[]; isSnippet?: boolean }
): Network {
  putLan(network)
  const selected = ref([...dialog.selected])
  const picker = {
    selected,
    toggle: (fingerprint: string): void => {
      selected.value = selected.value.includes(fingerprint)
        ? selected.value.filter((kept) => kept !== fingerprint)
        : [...selected.value, fingerprint]
    }
  }
  const shown = legacy.network(picker, () => dialog.isSnippet === true) as {
    network: Ref<boolean>
    reachable: Ref<Set<string> | null>
    networkNote: Ref<string | null>
  }
  return {
    view: () => ({
      isOffered: shown.network.value,
      reachable: shown.reachable.value === null ? null : [...shown.reachable.value],
      noteKey: shown.networkNote.value,
      selected: [...selected.value]
    }),
    change: async (next): Promise<void> => {
      putLan(next)
      await nextTick()
    },
    select: async (fingerprints): Promise<void> => {
      selected.value = [...fingerprints]
      await nextTick()
    }
  }
}
