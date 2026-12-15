// The one file that knows where the window's pure side of Sharing lives: the
// sealable shape of a diff, the wording of a refusal, finding a recipient,
// the picture of a fingerprint, and the three composables its dialogs stand
// on. The suites beside it are frozen through the conversion; only these
// bindings move.
import { nextTick, reactive, ref } from 'vue'
import { DEFAULT_TTL_HOURS as MODULE_DEFAULT_HOURS } from '../../../src/Modules/Sharing/Domain/Expiry/defaultTtlHours'
import { identiconCells as moduleCells } from '../../../src/Modules/Sharing/Domain/PublicKey/identiconCells'
import { keepSpan as moduleSpan } from '../../../src/Modules/Sharing/Domain/Expiry/keepSpan'
import { MAX_KEEP_HOURS as MODULE_MAX_HOURS } from '../../../src/Modules/Sharing/Domain/Expiry/maxKeepHours'
import { refusalKey } from '../../../src/Modules/Sharing/Domain/Sealing/refusalKey'
import { sealableFromDraft as moduleFromDraft } from '../../../src/Modules/Sharing/Domain/Sealing/sealableFromDraft'
import { sealableFromEntry as moduleFromEntry } from '../../../src/Modules/Sharing/Domain/Sealing/sealableFromEntry'
import { foundRecipients as moduleFound } from '../../../src/Modules/Sharing/Renderer/foundRecipients'
import type { Nearby } from '../../../src/Modules/Sharing/Renderer/Nearby'
import type { PickerModel } from '../../../src/Modules/Sharing/Renderer/PickerModel'
import { sortedRecipients as moduleSorted } from '../../../src/Modules/Sharing/Renderer/sortedRecipients'
import { useKeyName } from '../../../src/Modules/Sharing/Renderer/useKeyName'
import { useRecipientPicker } from '../../../src/Modules/Sharing/Renderer/useRecipientPicker'
import { useShareNetwork } from '../../../src/Modules/Sharing/Renderer/useShareNetwork'
import { t } from '../../../src/Shared/Ui/Locale/t'

type Fields = Readonly<Record<string, unknown>>
type Entry = Parameters<typeof moduleFromEntry>[0]
type Draft = Parameters<typeof moduleFromDraft>[0]

// ── the sealable shape of a diff ─────────────────────────────────────────────

export const DEFAULT_TTL_HOURS: number = MODULE_DEFAULT_HOURS
export const MAX_KEEP_HOURS: number = MODULE_MAX_HOURS

export interface Sealable {
  readonly name: string
  readonly createdAt: number
  readonly expiresAt: number
  readonly snapshot: unknown
  readonly tags: string[]
}

// How long a diff is kept, in milliseconds, for hours asked.
export function keepSpan(hours: unknown): number {
  return moduleSpan(hours as number | null | undefined)
}

export function sealableFromEntry(entry: Fields, payload: unknown, now?: number): Sealable {
  const saved = entry as unknown as Entry
  return now === undefined ? moduleFromEntry(saved, payload) : moduleFromEntry(saved, payload, now)
}

export function sealableFromDraft(draft: Fields, now?: number): Sealable {
  const typed = draft as unknown as Draft
  return now === undefined ? moduleFromDraft(typed) : moduleFromDraft(typed, now)
}

// ── what a refusal says ──────────────────────────────────────────────────────

export const textOf = (key: string, named?: Fields): string => t(key, named)

// The wording for a refusal's code; an unknown code says the fallback.
export function refusalText(code: unknown, fallbackKey?: string): string {
  return t(fallbackKey === undefined ? refusalKey(code) : refusalKey(code, fallbackKey))
}

// ── finding a recipient ──────────────────────────────────────────────────────

export interface Recipient {
  readonly fingerprint: string
  readonly label?: unknown
  readonly email?: unknown
}

export function sortedRecipients(keys: unknown): Recipient[] {
  return moduleSorted(keys as Recipient[] | null | undefined)
}

export function foundRecipients(
  keys: unknown,
  search?: { query?: string; isEmailOnly?: boolean }
): Recipient[] {
  const given = keys as Recipient[] | null | undefined
  return search === undefined ? moduleFound(given) : moduleFound(given, search)
}

// ── the picture of a fingerprint ─────────────────────────────────────────────

// Twenty-five cells, row by row: which are filled.
export function identiconCells(fingerprint: unknown): boolean[] {
  return moduleCells(fingerprint as string | null | undefined)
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

type Trusted = ReturnType<NonNullable<Parameters<typeof useKeyName>[1]>['trustedKeys']>

export function nameHint(name: string, clash?: Clash): NameHint {
  const typed = ref(name)
  const hint =
    clash === undefined
      ? useKeyName(typed)
      : useKeyName(typed, {
          trustedKeys: () => clash.trusted as unknown as Trusted,
          ...(clash.fingerprint === undefined
            ? {}
            : { fingerprint: (): string | null | undefined => clash.fingerprint })
        })
  return { problem: hint.problem.value, count: hint.count.value, message: hint.message.value }
}

// ── the recipient picker ─────────────────────────────────────────────────────

interface PickerView {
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

function pickerView(picker: PickerModel): PickerView {
  return {
    query: picker.query.value,
    isEmailOnly: picker.isEmailOnly.value,
    selected: [...picker.selected.value],
    activeIndex: picker.activeIndex.value,
    visible: printsOf(picker.visible.value),
    picked: printsOf(picker.picked.value),
    total: picker.total.value,
    isFiltered: picker.isFiltered.value,
    canSubmit: picker.canSubmit.value,
    hasEveryEmail: picker.hasEveryEmail.value
  }
}

type Shown = Parameters<typeof useRecipientPicker>[0]

export function openPicker(recipients: readonly Recipient[] | null, isEmailOnly?: boolean): Picker {
  const shown = ref(recipients) as unknown as Shown
  const picker =
    isEmailOnly === undefined ? useRecipientPicker(shown) : useRecipientPicker(shown, isEmailOnly)
  return {
    view: () => pickerView(picker),
    show: (next): void => {
      shown.value = next as Shown['value']
    },
    toggle: (fingerprint): void => {
      picker.toggle(fingerprint as string)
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
      else picker.reconcile(prefer as string)
    },
    isKeyConsumed: (key, handlers) =>
      handlers === undefined
        ? picker.isKeyConsumed({ key })
        : picker.isKeyConsumed({ key }, handlers)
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

interface NetworkView {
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
  const shown = useShareNetwork(picker, () => dialog.isSnippet === true, lan as unknown as Nearby)
  return {
    view: () => ({
      isOffered: shown.isOffered.value,
      reachable: shown.reachable.value === null ? null : [...shown.reachable.value],
      noteKey: shown.noteKey.value,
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
