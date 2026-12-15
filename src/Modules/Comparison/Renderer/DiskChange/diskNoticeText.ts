import { t } from '../../../../Shared/Ui/Locale/t'
import type { Moved } from './reloadedSlot'

function partText(names: readonly string[], keys: readonly [one: string, many: string]): string {
  const [only] = names
  if (only === undefined) return ''
  return names.length === 1 ? t(keys[0], { name: only }) : t(keys[1], { n: names.length })
}

// What to say of files that changed on disk, in one label: those that
// were reloaded, then those whose formatted copy was kept.
export function diskNoticeText(moved: readonly Moved[]): string {
  const namesOf = (isHeld: boolean): string[] =>
    moved.filter((one) => one.isHeld === isHeld).map((one) => one.name)
  const reloaded = partText(namesOf(false), ['diffNotices.reloadedOne', 'diffNotices.reloadedMany'])
  const held = partText(namesOf(true), ['diffNotices.heldOne', 'diffNotices.heldMany'])
  return [reloaded, held].filter((part) => part !== '').join(' ')
}
