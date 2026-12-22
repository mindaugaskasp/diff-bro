import { type ComputedRef, type Ref, computed, ref, watch } from 'vue'
import { type Popover, usePopover } from '../../../Shared/Ui/Menu/usePopover'
import { foundPrograms } from '../Domain/Program/foundPrograms'
import { hasProgramMenu } from '../Domain/Program/hasProgramMenu'
import type { Language } from '../Domain/Language/Language'
import { shownVersion } from '../Domain/Program/shownVersion'
import { typedPathToUse } from '../Domain/Program/typedPathToUse'
import type { RunnerStore } from './RunnerStore'
import type { FoundProgram } from '../Domain/Program/FoundProgram'
import type { LanguageStatus } from '../Domain/Program/LanguageStatus'

interface Asks {
  readonly choose: (index: number) => void
  readonly findAgain: () => void
  readonly browse: () => void
}

export interface ProgramField extends Asks {
  readonly draft: Ref<string>
  readonly version: ComputedRef<string | null>
  readonly programs: ComputedRef<FoundProgram[]>
  readonly hasMenu: ComputedRef<boolean>
  readonly canFindAgain: ComputedRef<boolean>
  readonly menu: Popover
  readonly submit: () => void
}

export interface FieldOf {
  readonly store: RunnerStore
  readonly language: Language
  readonly status: Ref<LanguageStatus | null>
}

// A program is named to main only by its row in what main found.
function asks({ store, language }: FieldOf, menu: Popover): Asks {
  return {
    choose: (index): void => {
      menu.close()
      void store.choose(language, index)
    },
    findAgain: (): void => {
      void store.findAgain(language)
    },
    browse: (): void => {
      void store.browse(language)
    }
  }
}

// The field a language's program is typed, picked or browsed into.
export function useProgramField(field: FieldOf): ProgramField {
  const { store, language, status } = field
  const draft = ref(status.value?.path ?? '')
  watch(
    () => status.value?.path,
    (path) => {
      draft.value = path ?? ''
    }
  )
  const menu = usePopover()
  return {
    ...asks(field, menu),
    draft,
    version: computed(() => shownVersion(draft.value, status.value)),
    programs: computed(() => foundPrograms(status.value)),
    hasMenu: computed(() => hasProgramMenu(status.value)),
    canFindAgain: computed(() => status.value?.isEnabled === true),
    menu,
    submit: (): void => {
      const path = typedPathToUse(draft.value, status.value)
      if (path !== null) void store.usePath(language, path)
    }
  }
}
