<script setup lang="ts">
import { computed, ref } from 'vue'
import { MermaidPreview } from '../../../Modules/Comparison/renderer'
import { RunButton, RunGutterButton } from '../../../Modules/Runner/renderer'
import {
  SnippetRepairConfirm,
  SnippetSecretMask,
  docTitleKey,
  useRepairConfirm,
  useSnippetEditorView,
  useSnippetFindKeys
} from '../../../Modules/Snippets/renderer'
import {
  JiraRendered,
  MarkdownRendered,
  RenderedEditor,
  useFormatToolbar
} from '../../../Modules/TextTools/renderer'
import FormatToolbar from '../../../Shared/Ui/Markup/FormatToolbar.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { diagramDesk } from '../Comparison/diagramDesk'
import SnippetDocumentHead from './SnippetDocumentHead.vue'
import SnippetEditorActions from './SnippetEditorActions.vue'
import SnippetHistoryPanel from './SnippetHistoryPanel.vue'
import SnippetStatusBar from './SnippetStatusBar.vue'
import { useMonacoInput } from '../Editor/useMonacoInput'
import { useSnippetCompare } from './useSnippetCompare'
import { useSnippetFileDrop } from './useSnippetFileDrop'
import { useSnippetInlineEdit } from './useSnippetInlineEdit'
import { useSnippetTabDraft } from './Draft/useSnippetTabDraft'
import { useEmptyContentHint } from './useEmptyContentHint'
import { useTabContent } from '../Tabs/useTabContent'
import TabRunPane from '../Runner/TabRunPane.vue'
import { useTabRun } from '../Runner/useTabRun'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useTabsStore } from '../Tabs/useTabsStore'

type Tab = NonNullable<ReturnType<typeof useTabsStore>['activeTab']>
interface Head {
  tagValues: () => { tags: string[]; tagColors: Record<string, string> } | null
  focusName: () => void
  focusTags: () => void
}

const props = defineProps<{ tab: Tab }>()
const tabs = useTabsStore()
const canvasClass = computed(() => `editor rendered ${useSettingsStore().documentLayout}`)
const isInFront = computed(() => tabs.activeId === props.tab.id)
const { editing, draft } = useSnippetTabDraft(props.tab, () => {
  plain.value = false
})
const { name, content, masked, language, isMermaid, isJira, isMarkdown, editMode } = draft
const { saveAsFile } = useTabContent(props.tab, draft, editing)
const isContentAsked = useEmptyContentHint({ content, editMode, isInFront: () => isInFront.value })

const container = ref<HTMLElement | null>(null)
const head = ref<Head | null>(null)
const isReadOnly = computed(() => !editMode.value)
const { applySelectionEdit, layout, openFind, cursor, ready, editorInstance } = useMonacoInput({
  container,
  content,
  language,
  readOnly: isReadOnly,
  options: { lineNumbersMinChars: 2, lineDecorationsWidth: 22, folding: false }
})
const docRoot = ref<HTMLElement | null>(null)
useSnippetFindKeys({ root: docRoot, editing: editMode, openFind })
const hasPreview = computed(() => isJira.value || isMarkdown.value)
const { plain, revealAndLayout } = useSnippetEditorView({
  layout,
  toggleReveal: draft.toggleReveal
})
const renderedEditor = ref<{ applyFormat: (id: string) => void } | null>(null)
const { actions: toolbarActions, applyAction } = useFormatToolbar({
  isMarkdown,
  applySelectionEdit,
  isPlain: plain,
  rendered: renderedEditor
})

const actions = ref<{ flash: () => void } | null>(null)
async function copyAndFlash(): Promise<void> {
  if (await draft.hasCopiedContent()) actions.value?.flash()
}
const { onDropFile } = useSnippetFileDrop(tabs)
const requestSave = (): void => {
  void draft.save(head.value?.tagValues() ?? null)
}
const docLabel = computed(() =>
  t(docTitleKey({ isNew: draft.isNew.value, isEditing: editMode.value }))
)

const inline = useSnippetInlineEdit({ draft, tab: props.tab, head, save: requestSave, onDropFile })
const repairing = useRepairConfirm({
  isSaved: computed(() => !draft.isNew.value),
  run: inline.repair
})

const snippetRun = useTabRun({ tab: props.tab, draft, editing, editorInstance, ready })
const isHistoryShown = ref(false)
const { canCompare, compareWith } = useSnippetCompare(editing, draft.secret)
</script>

<template>
  <section
    ref="docRoot"
    class="snippet-doc"
    data-tour="snippet-editor"
    role="region"
    :aria-label="docLabel"
    @keydown.capture="inline.onKeydown"
  >
    <SnippetDocumentHead
      ref="head"
      v-model:name="name"
      :initial-tags="draft.initialTags"
      :is-editing="editMode"
      :is-name-needed="editMode && !!content.trim() && !name.trim()"
      :is-read-only="isReadOnly"
      @edit-tags="inline.editTags"
      @edit-name="inline.editName"
      @tags-change="draft.setTags"
    />
    <Teleport v-if="isInFront" to="#toolbar-doc-actions" defer>
      <RunButton :snippet-run="snippetRun" />
      <SnippetEditorActions
        ref="actions"
        :is-editing="editMode"
        :name="name"
        :content="content"
        :language="language"
        :has-content="!!content"
        :can-save="inline.canSave.value"
        :is-secret="draft.secret.value"
        :is-masked="masked"
        :snippet-id="editing.id"
        :can-compare="canCompare"
        :can-repair="draft.canRepair.value"
        @replace-content="draft.replaceContent"
        @repair="repairing.request"
        @compare="compareWith"
        @copy="copyAndFlash"
        @capture="draft.captureImage"
        @reveal="revealAndLayout"
        @save="requestSave"
        @history="isHistoryShown = !isHistoryShown"
        @save-as-file="saveAsFile"
      />
    </Teleport>
    <div class="doc-body">
      <div class="doc-main">
        <FormatToolbar
          v-if="hasPreview"
          :actions="toolbarActions"
          :is-disabled="!editMode"
          @action="applyAction"
        />
        <div
          class="editor-area"
          data-tour="snippet-body"
          :class="{ editing: editMode }"
          @mousedown.capture="inline.onContentPointerDown"
          @dragover.capture.prevent.stop
          @drop.capture.prevent.stop="inline.dropFile"
        >
          <span v-if="!editMode && !masked" class="edit-cue" aria-hidden="true">
            {{ $t('snippetDocument.clickToEdit') }}
          </span>
          <div v-if="(!hasPreview || plain) && !masked" ref="container" class="editor"></div>
          <div v-if="hasPreview && !plain && !masked" :class="canvasClass">
            <RenderedEditor
              v-if="editMode"
              ref="renderedEditor"
              v-model:content="content"
              class="page"
              :dialect="isMarkdown ? 'markdown' : 'jira'"
            />
            <JiraRendered v-else-if="isJira" class="page" :content="content" />
            <MarkdownRendered v-else class="page" :content="content" />
          </div>
          <SnippetSecretMask v-if="masked" />
        </div>
        <RunGutterButton
          :spot="snippetRun.gutter.spot.value"
          @run="snippetRun.gutter.press()"
          @enter="snippetRun.gutter.enter()"
          @leave="snippetRun.gutter.leave()"
        />
        <TabRunPane :tab-key="tab.id" :snippet-run="snippetRun" />
        <p v-if="isContentAsked" class="required-hint">
          {{ $t('snippetEditorDialog.aSnippetNeedsContentTo') }}
        </p>
        <MermaidPreview
          v-if="isMermaid && !masked"
          :desk="diagramDesk"
          :code="content"
          @expand="draft.expandDiagram"
        />
        <SnippetStatusBar
          v-if="!masked"
          v-model:is-plain="plain"
          :content="content"
          :language="language"
          :cursor="cursor"
          :has-preview="hasPreview"
          :chosen-language="draft.chosenLanguage.value"
          :is-editing="editMode"
          :opened-from="editing.id ? '' : (editing.openedFrom ?? '')"
          @update:chosen-language="inline.setLanguage"
        />
      </div>
      <SnippetHistoryPanel
        v-if="isHistoryShown && editing.id"
        :snippet-id="editing.id"
        @close="isHistoryShown = false"
      />
    </div>
    <SnippetRepairConfirm
      v-if="repairing.asking.value"
      :name="name"
      @confirm="repairing.confirm"
      @cancel="repairing.cancel"
    />
  </section>
</template>

<style scoped src="./Styles/SnippetEditor.css"></style>
<style scoped src="./Styles/SnippetDocument.css"></style>
