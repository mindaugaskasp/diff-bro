import type { Ref } from 'vue'

// Escape belongs to these first: shutting find or a list of suggestions
// is not "stop editing".
const OWNS_ESCAPE = '.find-widget, .suggest-widget, .tag-pop, .tt-pop, [role="dialog"]'
const OPEN_WIDGET = '.find-widget.visible, .suggest-widget.visible'

export interface InlineEditState {
  readonly editMode: Ref<boolean>
  readonly isDirty: Ref<boolean>
  readonly ['masked']: Ref<boolean>
  readonly isNew: Ref<boolean>
}

export interface InlineKeyPress {
  readonly key: string
  readonly target?: unknown
  readonly currentTarget?: unknown
}

const isClaimed = (pressed: InlineKeyPress): boolean =>
  (pressed.target instanceof Element && pressed.target.closest(OWNS_ESCAPE) !== null) ||
  (pressed.currentTarget instanceof Element &&
    pressed.currentTarget.querySelector(OPEN_WIDGET) !== null)

// A snippet document's ways into editing and out of it. The key handler
// is bound in the capture phase: the editor marks every Escape handled,
// widget open or not.
export function useInlineEdit(state: InlineEditState): {
  onContentPointerDown: () => void
  onKeydown: (pressed: InlineKeyPress) => void
} {
  const { editMode, isDirty, isNew } = state
  const mayLeave = (): boolean => editMode.value && !isDirty.value && !isNew.value
  return {
    onContentPointerDown: (): void => {
      if (!state.masked.value) editMode.value = true
    },
    onKeydown: (pressed): void => {
      if (pressed.key === 'Escape' && mayLeave() && !isClaimed(pressed)) editMode.value = false
    }
  }
}
