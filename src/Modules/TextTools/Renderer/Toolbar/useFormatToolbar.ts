import { type ComputedRef, type Ref, computed } from 'vue'
import { applyJiraAction } from '../../Domain/Toolbar/applyJiraAction'
import { applyMarkdownAction } from '../../Domain/Toolbar/applyMarkdownAction'
import { JIRA_ACTIONS } from '../../Domain/Toolbar/jiraActions'
import { MARKDOWN_ACTIONS } from '../../Domain/Toolbar/markdownActions'
import type { ToolbarAction } from '../../Domain/Toolbar/ToolbarAction'
import type { SelectionRange } from '../../Domain/Toolbar/SelectionRange'

type SourceEdit = (selection: SelectionRange) => SelectionRange | null

export interface ToolbarEditors {
  readonly isMarkdown: Readonly<Ref<boolean>>
  // The source editor's own way of applying an edit at its selection.
  readonly applySelectionEdit: (edit: SourceEdit) => void
  // Which editor is on screen; without it, the source editor always is.
  readonly isPlain?: Readonly<Ref<boolean>> | undefined
  readonly rendered?:
    Readonly<Ref<{ readonly applyFormat: (id: string) => void } | null>> | undefined
}

export interface FormatToolbar {
  readonly actions: ComputedRef<readonly ToolbarAction[]>
  readonly applyAction: (id: string) => void
}

// One toolbar row for two languages and two editors. The editors take an action
// differently and cannot be made one: the source is edited at an offset, the
// rendered view in its DOM.
export function useFormatToolbar(editors: ToolbarEditors): FormatToolbar {
  const apply = (id: string, selection: SelectionRange): SelectionRange | null =>
    editors.isMarkdown.value ? applyMarkdownAction(id, selection) : applyJiraAction(id, selection)
  return {
    actions: computed(() => (editors.isMarkdown.value ? MARKDOWN_ACTIONS : JIRA_ACTIONS)),
    applyAction: (id): void => {
      if (editors.isPlain?.value === false) editors.rendered?.value?.applyFormat(id)
      else editors.applySelectionEdit((selection) => apply(id, selection))
    }
  }
}
