import { type ComputedRef, type Ref, computed, ref } from 'vue'
import {
  type ListedShortcutGroup,
  matchingShortcutGroups
} from '../Domain/Shortcut/matchingShortcutGroups'

export interface ShortcutFilter {
  readonly query: Ref<string>
  readonly shown: ComputedRef<readonly ListedShortcutGroup[]>
  readonly onEscape: (pressed: KeyboardEvent) => void
}

// Escape empties the filter before it closes the dialog, as the recipient picker's does.
export function useShortcutFilter(
  listed: () => readonly ListedShortcutGroup[],
  close: () => void
): ShortcutFilter {
  const query = ref('')
  function onEscape(pressed: KeyboardEvent): void {
    pressed.stopPropagation()
    if (query.value === '') close()
    else query.value = ''
  }
  return {
    query,
    shown: computed(() => matchingShortcutGroups(listed(), query.value)),
    onEscape
  }
}
