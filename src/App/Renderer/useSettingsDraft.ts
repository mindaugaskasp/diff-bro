import { type ComputedRef, type Ref, computed, onBeforeUnmount } from 'vue'
import { draftStores } from './draftStores'
import { type DraftChoice, SettingsDraftSession } from './SettingsDraftSession'

export interface SettingsDraft {
  readonly isDirty: ComputedRef<boolean>
  readonly asking: Ref<boolean>
  // The name the dialog's Save reads.
  readonly ['save']: () => void
  readonly requestClose: (after?: (() => void) | null) => void
  readonly answer: (choice: DraftChoice) => void
}

// Settings edits apply live, so the reader sees them, but reach disk only on
// Save; closing with unsaved edits asks first.
export function useSettingsDraft({ close }: { readonly close: () => void }): SettingsDraft {
  const session = new SettingsDraftSession(draftStores(), close)
  session.begin()
  onBeforeUnmount(() => {
    session.discard()
  })
  return {
    isDirty: computed(() => session.isDirty()),
    asking: session.asking,
    ['save']: (): void => {
      session.commit()
    },
    requestClose: (after): void => {
      session.requestClose(after)
    },
    answer: (choice): void => {
      session.answer(choice)
    }
  }
}
