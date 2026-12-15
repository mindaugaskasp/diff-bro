import { type Ref, ref } from 'vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { fillTemplate } from '../../Domain/Template/fillTemplate'
import { parseTemplateVars } from '../../Domain/Template/parseTemplateVars'
import { presetFills } from '../../Domain/Template/presetFills'
import type { SnippetStore } from '../Library/SnippetStore'

export interface FillDesk {
  readonly shouldPrefillDates: () => boolean
  readonly locale: () => string
  readonly copyText: (text: string) => Promise<unknown>
  readonly showNotice: (text: string) => void
  // What the last fill-in was for.
  readonly noteFill: (snippetId: string | null) => void
}

export interface SnippetFill {
  readonly name: string
  readonly vars: string[]
  readonly values: Ref<Record<string, string>>
  readonly copyFilled: () => Promise<void>
  readonly close: () => void
}

// The fill-in over what the store holds pending. A blank left empty is
// copied as written.
export function useSnippetFill(store: SnippetStore, desk: FillDesk): SnippetFill {
  const { name = 'snippet', content = '', snippetId = null } = store.pendingFill ?? {}
  const vars = parseTemplateVars(content)
  const blanks = Object.fromEntries(vars.map((blank) => [blank, '']))
  const values = ref(
    desk.shouldPrefillDates() ? presetFills(vars, { locale: desk.locale() }) : blanks
  )
  const close = (): void => {
    store.closeFill()
  }
  const copyFilled = async (): Promise<void> => {
    await desk.copyText(fillTemplate(content, values.value))
    desk.showNotice(t('snippetFillDialog.copied', { name }))
    desk.noteFill(snippetId)
    close()
  }
  return { name, vars, values, copyFilled, close }
}
