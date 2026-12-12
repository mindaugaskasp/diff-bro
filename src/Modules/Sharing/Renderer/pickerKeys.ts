import type { KeyReactions, PickerModel } from './PickerModel'

type Press = (picker: PickerModel, reactions: KeyReactions) => boolean

const stepBy =
  (delta: number): Press =>
  (picker) => {
    picker.move(delta)
    return true
  }

// Only while the field is empty: otherwise a space in a name would not type
// and would pick whatever row was active, in a picker whose whole job is
// sealing for the right people.
const isActivePicked: Press = (picker) => {
  const row = picker.query.value === '' ? picker.visible.value[picker.activeIndex.value] : undefined
  if (!row) return false
  picker.toggle(row.fingerprint)
  return true
}

const isSubmitted: Press = (picker, { onSubmit }) => {
  if (!picker.canSubmit.value) return false
  onSubmit?.()
  return true
}

// Two stages: a filtered list is left before the dialog is.
const isSteppedBack: Press = (picker, { onClose }) => {
  if (picker.query.value === '') onClose?.()
  else picker.setQuery('')
  return true
}

// One entry per key. Each answers whether it consumed the press.
export const PICKER_KEYS: ReadonlyMap<string, Press> = new Map([
  ['ArrowDown', stepBy(1)],
  ['ArrowUp', stepBy(-1)],
  [' ', isActivePicked],
  ['Enter', isSubmitted],
  ['Escape', isSteppedBack]
])
