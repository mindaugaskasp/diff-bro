<script setup>
import { reactive, ref, computed, watch } from 'vue'
import { useTabsStore } from '../../../App/Renderer/useTabsStore'
import { useDiffStore } from '../../../App/Renderer/useDiffStore'
import { useSnippetDraft } from '../../../App/Renderer/useSnippetDraft'
import { useFormatToolbar } from '../../../Modules/TextTools/renderer'
import { useSnippetEditorView } from '../../../Modules/Snippets/renderer'
import { useMonacoInput } from '../../../App/Renderer/useMonacoInput'
import { useSnippetFileDrop } from '../../../App/Renderer/useSnippetFileDrop'
import { useSnippetFindKeys } from '../../../Modules/Snippets/renderer'
import { useSnippetInlineEdit } from '../../../App/Renderer/useSnippetInlineEdit'
import SnippetDocumentHead from '../../../App/Renderer/SnippetDocumentHead.vue'
import SnippetEditorActions from '../../../App/Renderer/SnippetEditorActions.vue'
import { SnippetSecretMask } from '../../../Modules/Snippets/renderer'
import SnippetHistoryPanel from '../../../App/Renderer/SnippetHistoryPanel.vue'
import SnippetStatusBar from '../../../App/Renderer/SnippetStatusBar.vue'
import { SnippetFormatConfirm } from '../../../Modules/Snippets/renderer'
import { useFormatConfirm } from '../../../Modules/Snippets/renderer'
import { MermaidPreview } from '../../../Modules/Comparison/renderer'
import { diagramDesk } from '../../../App/Renderer/diagramDesk'
import FormatToolbar from '../../../Shared/Ui/FormatToolbar.vue'
import { JiraRendered, MarkdownRendered, RenderedEditor } from '../../../Modules/TextTools/renderer'
import { useTabContent } from '../../../App/Renderer/useTabContent'
import { t } from '../../../Shared/Ui/t'
import { docTitleKey } from '../../../Modules/Snippets/renderer'
import { RunButton, RunGutterButton, RunPane } from '../../../Modules/Runner/renderer'
import { useTabRun } from '../../../App/Renderer/useTabRun'

const props = defineProps({ tab: { type: Object, required: true } })
const tabs = useTabsStore()
const inFront = computed(() => tabs.activeId === props.tab.id)
const editing = reactive({ ...(props.tab.snippet.initial ?? {}), id: props.tab.snippet.id })
const draft = useSnippetDraft({
  editing,
  onClose: () => {
    tabs.setSnippetMeta(props.tab.id, { dirty: false })
    tabs.requestClose(props.tab.id)
  },
  onSaved: (id) => {
    tabs.setSnippetMeta(props.tab.id, { snippetId: id })
    draft.editMode.value = false
    // Saved, it reads as an existing snippet opened fresh: masked, and rendered.
    draft.revealed.value = false
    plain.value = false
  }
})
const { name, content, masked, language, isMermaid, isJira, isMarkdown, editMode } = draft
const { saveAsFile } = useTabContent(props.tab, draft, editing)

watch(name, (n) => tabs.setSnippetMeta(props.tab.id, { title: n.trim() }), { immediate: true })
watch(draft.isDirty, (d) => tabs.setSnippetMeta(props.tab.id, { dirty: d }), { immediate: true })

const container = ref(null)
const head = ref(null)
const readOnly = computed(() => !editMode.value)
const { applySelectionEdit, layout, openFind, cursor, ready, editorInstance } = useMonacoInput({
  container,
  content,
  language,
  readOnly,
  options: { lineNumbersMinChars: 2, lineDecorationsWidth: 22, folding: false }
})
const docRoot = ref(null)
useSnippetFindKeys({ root: docRoot, editing: editMode, openFind })
const hasPreview = computed(() => isJira.value || isMarkdown.value)
const { plain, revealAndLayout } = useSnippetEditorView({
  layout,
  toggleReveal: draft.toggleReveal
})
const renderedEditor = ref(null)
const { actions: toolbarActions, applyAction } = useFormatToolbar({
  isMarkdown,
  applySelectionEdit,
  isPlain: plain,
  rendered: renderedEditor
})

const actions = ref(null)
async function copyAndFlash() {
  if (await draft.hasCopiedContent()) actions.value?.flash()
}
const { onDropFile } = useSnippetFileDrop(tabs)
const saveSnippet = () => draft.save(head.value.tagValues())

const docLabel = computed(() =>
  t(docTitleKey({ isNew: draft.isNew.value, isEditing: editMode.value }))
)

const inline = useSnippetInlineEdit({ draft, tab: props.tab, head, save: saveSnippet, onDropFile })
const formatting = useFormatConfirm({
  isSaved: computed(() => !draft.isNew.value),
  run: inline.repair
})

const snippetRun = useTabRun({ tab: props.tab, draft, editing, editorInstance, ready })
const showHistory = ref(false)
const compareWith = () =>
  editing.id
    ? useDiffStore().dropSnippets([editing.id], 'left')
    : useDiffStore().drop('left', editing.openedPath)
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
      :is-read-only="readOnly"
      @edit-tags="inline.editTags"
      @edit-name="inline.editName"
      @tags-change="draft.setTags"
    />
    <Teleport v-if="inFront" to="#toolbar-doc-actions" defer>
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
        :can-compare="!!(editing.id || editing.openedPath) && !draft.secret.value"
        :can-repair="draft.canRepair.value"
        @replace-content="draft.replaceContent"
        @repair="formatting.request"
        @compare="compareWith"
        @copy="copyAndFlash"
        @capture="draft.captureImage"
        @reveal="revealAndLayout"
        @save="saveSnippet"
        @history="showHistory = !showHistory"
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
          <RenderedEditor
            v-if="hasPreview && !plain && !masked && editMode"
            ref="renderedEditor"
            v-model:content="content"
            class="editor rendered"
            :dialect="isMarkdown ? 'markdown' : 'jira'"
          />
          <template v-else-if="hasPreview && !plain && !masked">
            <JiraRendered v-if="isJira" class="editor rendered" :content="content" />
            <MarkdownRendered v-else class="editor rendered" :content="content" />
          </template>
          <SnippetSecretMask v-if="masked" />
        </div>
        <RunGutterButton
          :spot="snippetRun.gutter.spot.value"
          @run="snippetRun.gutter.press()"
          @enter="snippetRun.gutter.enter()"
          @leave="snippetRun.gutter.leave()"
        />
        <RunPane :tab-key="tab.id" :snippet-run="snippetRun" />
        <p v-if="editMode && !content.trim()" class="required-hint">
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
        v-if="showHistory && editing.id"
        :snippet-id="editing.id"
        @close="showHistory = false"
      />
    </div>
    <SnippetFormatConfirm
      v-if="formatting.asking.value"
      :name="name"
      @confirm="formatting.confirm"
      @cancel="formatting.cancel"
    />
  </section>
</template>

<style scoped src="../../../App/Renderer/Styles/SnippetEditor.css"></style>
<style scoped src="../../../App/Renderer/Styles/SnippetDocument.css"></style>
