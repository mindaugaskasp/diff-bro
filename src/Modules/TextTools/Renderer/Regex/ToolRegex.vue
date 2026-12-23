<script setup lang="ts">
// Matches are highlighted by rendering the segments the engine returns as
// spans: building markup from a user's own subject is what hard rule 8 forbids.
import { computed, ref } from 'vue'
import type { CopyText } from '../../../../Shared/Ports/CopyText'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { REGEX_FLAG_NAMES } from '../../Domain/Regex/regexFlagNames'
import { REGEX_FLAGS } from '../../Domain/Regex/regexFlags'
import { replacedOutput } from '../../Domain/Regex/replacedOutput'
import { runRegex } from '../../Domain/Regex/runRegex'
import { useCopy } from '../ToolPanel/useCopy'
import { useToolDraft } from '../ToolPanel/useToolDraft'

const props = withDefaults(defineProps<{ isCompact?: boolean; copyText: CopyText }>(), {
  isCompact: false
})

const pattern = useToolDraft('regex.pattern')
const flags = ref<string[]>(['g'])
const subject = useToolDraft('regex.subject')
const replacement = ref('')

const toggleFlag = (flag: string): void => {
  flags.value = flags.value.includes(flag)
    ? flags.value.filter((held) => held !== flag)
    : [...flags.value, flag]
}

const search = computed(() => ({ pattern: pattern.value, flags: flags.value }))
const outcome = computed(() => runRegex(search.value, subject.value))
const current = computed(() => outcome.value.matches[0])
const replacedText = computed(() =>
  replacement.value === '' ? '' : replacedOutput(search.value, subject.value, replacement.value)
)

const { copied, copy } = useCopy((text) => props.copyText(text))
</script>

<template>
  <div class="tre tool-panel" :class="{ compact: isCompact }">
    <div class="tre-pat">
      <span class="tre-slash">/</span>
      <input
        v-model="pattern"
        class="tre-field tool-field tool-field--line mono"
        spellcheck="false"
        :placeholder="$t('toolRegex.pattern')"
        :aria-label="$t('toolRegex.regularExpression')"
      />
      <span class="tre-slash">/</span>
    </div>
    <div class="tre-flags">
      <button
        v-for="f in REGEX_FLAGS"
        :key="f"
        class="tre-flag"
        :class="{ on: flags.includes(f) }"
        :aria-pressed="flags.includes(f)"
        :data-flag="f"
        :data-tip="$t(REGEX_FLAG_NAMES[f].tipKey)"
        @click="toggleFlag(f)"
      >
        <span class="tre-flag-key mono">{{ f }}</span>
        {{ $t(REGEX_FLAG_NAMES[f].wordKey) }}
      </button>
    </div>

    <textarea
      v-model="subject"
      class="tre-in tool-field tool-box"
      :placeholder="$t('toolRegex.pasteTheTextToTest')"
      spellcheck="false"
      :aria-label="$t('toolRegex.subjectText')"
    ></textarea>

    <p v-if="outcome.error" class="tre-err">{{ outcome.error }}</p>
    <template v-else>
      <div class="tre-bh">
        <span>{{ $t('count.matches', outcome.matches.length) }}</span>
        <span v-if="outcome.isTruncated" class="tre-warn">
          {{ $t('toolRegex.tooSlow') }}
        </span>
        <span v-else-if="outcome.isCapped" class="tre-warn">{{
          $t('toolRegex.firstMatchesOnly')
        }}</span>
      </div>

      <p class="tre-out mono tool-box">
        <span v-for="(seg, i) in outcome.segments" :key="i" :class="{ hit: seg.isMatch }">{{
          seg.text
        }}</span>
      </p>

      <div v-if="current?.groups.length" class="tre-groups">
        <div v-for="g in current.groups" :key="g.name" class="tre-group">
          <span class="tre-gname">{{ g.name }}</span>
          <span class="tre-gval mono">{{ g.text ?? '—' }}</span>
        </div>
      </div>

      <div class="tre-replace">
        <input
          v-model="replacement"
          class="tre-field tool-field tool-field--line tool-field--prose"
          spellcheck="false"
          :placeholder="$t('toolRegex.replacePlaceholder')"
          :aria-label="$t('toolRegex.replacement')"
        />
        <button
          v-if="replacedText"
          class="btn btn-icon btn-icon-xs tre-copy"
          :aria-label="$t('common.copy')"
          :data-tip="$t('common.copy')"
          @click="copy(replacedText)"
        >
          <AppIcon :name="copied ? 'check' : 'copy'" />
        </button>
      </div>
      <pre v-if="replacedText" class="tre-preview mono tool-box">{{ replacedText }}</pre>
    </template>
  </div>
</template>

<style scoped src="./Styles/ToolRegex.css"></style>
