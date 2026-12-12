import { type Ref, computed, ref } from 'vue'
import { foundRecipients } from './foundRecipients'
import { PICKER_KEYS } from './pickerKeys'
import type { Recipient } from './Recipient'
import type { PickerModel } from './PickerModel'
import { reconciledSelection } from './reconciledSelection'

type Recipients = Ref<readonly Recipient[] | null>
type Selection = Pick<PickerModel, 'selected' | 'picked' | 'toggle' | 'canSubmit'> &
  Pick<PickerModel, 'hasEveryEmail'>
type Listing = Pick<PickerModel, 'query' | 'isEmailOnly' | 'activeIndex' | 'visible'> &
  Pick<PickerModel, 'setQuery' | 'setEmailOnly' | 'move'>

const textOf = (given: unknown): string =>
  typeof given === 'string' || typeof given === 'number' ? String(given) : ''

function useSelection(recipients: Recipients): Selection {
  const selected = ref<string[]>([])
  const picked = computed(() =>
    (recipients.value ?? []).filter((key) => selected.value.includes(key.fingerprint))
  )
  const toggle = (fingerprint: string | null | undefined): void => {
    if (!fingerprint) return
    selected.value = selected.value.includes(fingerprint)
      ? selected.value.filter((kept) => kept !== fingerprint)
      : [...selected.value, fingerprint]
  }
  const canSubmit = computed(() => picked.value.length > 0)
  const hasEveryEmail = computed(
    () => canSubmit.value && picked.value.every((key) => Boolean(key.email))
  )
  return { selected, picked, toggle, canSubmit, hasEveryEmail }
}

function useListing(recipients: Recipients, isEmailOnlyAtFirst: boolean): Listing {
  const query = ref('')
  const isEmailOnly = ref(isEmailOnlyAtFirst)
  const activeIndex = ref(0)
  const visible = computed(() =>
    foundRecipients(recipients.value, { query: query.value, isEmailOnly: isEmailOnly.value })
  )
  // A change of what is listed starts again at the first row.
  const restartWith = (change: () => void): void => {
    change()
    activeIndex.value = 0
  }
  const setQuery = (next: unknown): void => {
    restartWith(() => (query.value = textOf(next)))
  }
  const setEmailOnly = (next: unknown): void => {
    restartWith(() => (isEmailOnly.value = next === true))
  }
  const move = (delta: number): void => {
    const count = visible.value.length
    if (count > 0) activeIndex.value = (activeIndex.value + delta + count) % count
  }
  return { query, isEmailOnly, activeIndex, visible, setQuery, setEmailOnly, move }
}

// The picker's state and its keyboard guards, out of the dialog so they are
// tested on their own.
export function useRecipientPicker(
  recipients: Recipients,
  isEmailOnlyAtFirst = false
): PickerModel {
  const selection = useSelection(recipients)
  const listing = useListing(recipients, isEmailOnlyAtFirst)
  const total = computed(() => (recipients.value ?? []).length)
  const picker: PickerModel = {
    ...selection,
    ...listing,
    total,
    isFiltered: computed(() => listing.visible.value.length !== total.value),
    reconcile: (preferred): void => {
      const known = (recipients.value ?? []).map((key) => key.fingerprint)
      selection.selected.value = reconciledSelection(selection.selected.value, known, preferred)
      const last = listing.visible.value.length - 1
      listing.activeIndex.value = Math.max(0, Math.min(listing.activeIndex.value, last))
    },
    isKeyConsumed: (event, reactions = {}) =>
      PICKER_KEYS.get(event.key)?.(picker, reactions) ?? false
  }
  return picker
}
