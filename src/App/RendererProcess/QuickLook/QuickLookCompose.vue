<script setup lang="ts">
// Highlighted textarea (useHighlightedInput), never Monaco: it would cost the instant summon.
import { computed, nextTick, toRef } from 'vue'
import {
  type FooterLine,
  LauncherFooter,
  composeKeyAction
} from '../../../Modules/QuickLook/renderer'
import { LanguageSelect } from '../../../Modules/Snippets/renderer'
import {
  JiraRendered,
  MarkdownRendered,
  useFormatToolbar
} from '../../../Modules/TextTools/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import FormatToolbar from '../../../Shared/Ui/Markup/FormatToolbar.vue'
import { useHighlightedInput } from '../../../Shared/Ui/Highlight/useHighlightedInput'
import { useTextareaMarkup } from '../../../Shared/Ui/Markup/useTextareaMarkup'
import SnippetNameField from '../Snippets/SnippetNameField.vue'
import { languageName } from './launcherPorts'

const props = withDefaults(
  defineProps<{
    canSave?: boolean
    isSaving?: boolean
    canStepBack?: boolean
    resolvedLanguage?: string
    isDraftKept?: boolean
    isAskingDiscard?: boolean
    footer: FooterLine
    isMac?: boolean
  }>(),
  {
    canSave: false,
    isSaving: false,
    canStepBack: false,
    resolvedLanguage: 'plaintext',
    isDraftKept: false,
    isAskingDiscard: false,
    isMac: false
  }
)
const name = defineModel<string>('name', { required: true })
const body = defineModel<string>('body', { required: true })
const language = defineModel<string>('language', { required: true })
const emit = defineEmits<{ save: []; back: []; discard: []; dismiss: []; open: [] }>()

const { textareaEl, overlayEl, lines, isPlain, onScroll, onCompositionStart, onCompositionEnd } =
  useHighlightedInput({ text: body, language: toRef(props, 'resolvedLanguage') })
function keepOverlay(element: unknown): void {
  overlayEl.value = element instanceof HTMLElement ? element : null
}

// The two languages written IN markup get the main editor's row of buttons, off the RESOLVED
// language, so a body detected as Markdown on Auto gets it without anyone naming the language.
const isMarkdown = computed(() => props.resolvedLanguage === 'markdown')
const hasMarkup = computed(() => isMarkdown.value || props.resolvedLanguage === 'jira')
const { applySelectionEdit } = useTextareaMarkup(textareaEl, body)
const { actions: markupActions, applyAction } = useFormatToolbar({ isMarkdown, applySelectionEdit })

const EMITTED = {
  dismiss: (): void => {
    emit('dismiss')
  },
  back: (): void => {
    emit('back')
  },
  open: (): void => {
    emit('open')
  },
  ['save']: (): void => {
    emit('save')
  }
}
function onKeydown(pressed: KeyboardEvent): void {
  const action = composeKeyAction(pressed, {
    canStepBack: props.canStepBack,
    canSave: props.canSave
  })
  if (action === 'none') return
  if (action !== 'dismiss') pressed.preventDefault()
  if (action !== 'swallowed') EMITTED[action]()
}

// The body is what makes a snippet and the name is optional, so typing starts
// where the content goes; Shift+Tab reaches the name, then the language.
defineExpose({ focus: () => nextTick(() => textareaEl.value?.focus()) })
</script>

<template>
  <div class="ql-compose" @keydown="onKeydown">
    <div class="ql-compose-head band drag-band">
      <button
        type="button"
        class="btn btn-icon ql-compose-back"
        :data-tip="$t('quickLook.backTip')"
        :aria-label="$t('quickLook.backLabel')"
        @click="emit('back')"
      >
        <AppIcon name="chevron-left" />
      </button>
      <SnippetNameField
        v-model="name"
        class="ql-compose-namefield"
        input-class="ql-compose-name"
        :placeholder="$t('quickLookCompose.nameOptional')"
        :label="$t('quickLookCompose.nameOptional')"
      />
      <span v-if="isDraftKept" class="ql-compose-draft">{{ $t('quickLookCompose.draft') }}</span>
      <template v-if="isAskingDiscard">
        <span class="ql-compose-ask" role="status">{{ $t('quickLookCompose.discardDraft') }}</span>
        <button class="btn btn-sm btn-danger ql-compose-discard" @click="emit('discard')">
          {{ $t('quickLookCompose.discard') }}
        </button>
      </template>
      <button class="btn btn-primary btn-sm" :disabled="!canSave" @click="emit('save')">
        <AppIcon name="save" /> {{ isSaving ? $t('quickLookCompose.saving') : $t('common.save') }}
      </button>
    </div>

    <FormatToolbar v-if="hasMarkup" :actions="markupActions" @action="applyAction" />

    <div class="ql-compose-body">
      <div class="ql-compose-split" :class="{ previewing: hasMarkup }">
        <div class="ql-compose-field">
          <!-- Whitespace between these tags RENDERS and shifts every line. -->
          <pre :ref="keepOverlay" class="ql-compose-hl" aria-hidden="true"><div
            v-for="(spans, row) in lines"
            :key="row"
            class="ql-compose-line"
          ><span
            v-for="(span, column) in spans"
            :key="column"
            :class="span.role && `syn-${span.role}`"
          >{{ span.text }}</span></div></pre>
          <textarea
            ref="textareaEl"
            v-model="body"
            class="ql-compose-text"
            :class="{ plain: isPlain }"
            :placeholder="$t('quickLookCompose.pasteOrTypeTheSnippet')"
            :aria-label="$t('quickLookCompose.snippetText')"
            spellcheck="false"
            @scroll="onScroll"
            @compositionstart="onCompositionStart"
            @compositionend="onCompositionEnd"
          ></textarea>
        </div>
        <!-- Markup is written to be read as its rendered form, so it is drawn
             beside the syntax rather than behind a toggle. -->
        <div v-if="hasMarkup" class="ql-compose-preview">
          <MarkdownRendered v-if="isMarkdown" :content="body" />
          <JiraRendered v-else :content="body" />
        </div>
      </div>
    </div>

    <LauncherFooter
      class="ql-compose-foot drag-band"
      :line="footer"
      :is-mac="isMac"
      :language-name="languageName"
    >
      <template #lead>
        <LanguageSelect
          v-model="language"
          class="ql-compose-lang"
          :resolved="resolvedLanguage"
          :label="$t('quickLookCompose.language')"
        />
      </template>
    </LauncherFooter>
  </div>
</template>

<style scoped src="../../../Modules/QuickLook/Renderer/Styles/LauncherCompose.css"></style>
