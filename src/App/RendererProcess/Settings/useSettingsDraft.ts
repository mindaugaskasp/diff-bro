import { type ComputedRef, computed, onBeforeUnmount } from 'vue'
import { draftStores } from './draftStores'
import { SettingsDraftSession } from './SettingsDraftSession'

export interface SettingsDraft {
  readonly isDirty: ComputedRef<boolean>
  // The name the dialog's Save reads.
  readonly ['save']: () => void
  readonly leave: (after?: (() => void) | null) => void
}

// Settings edits apply live, so the reader sees them, but reach disk only on
// Save; leaving any other way drops them.
export function useSettingsDraft({ close }: { readonly close: () => void }): SettingsDraft {
  const session = new SettingsDraftSession(draftStores(), close)
  session.begin()
  onBeforeUnmount(() => {
    session.discard()
  })
  return {
    isDirty: computed(() => session.isDirty()),
    ['save']: (): void => {
      session.commit()
    },
    leave: (after): void => {
      session.leave(after)
    }
  }
}
