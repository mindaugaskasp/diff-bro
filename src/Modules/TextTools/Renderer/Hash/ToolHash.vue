<script setup lang="ts">
// Every algorithm at once, not a picker: the question a checksum tool answers
// is which of these matches what was published. Digests come from main; a file
// is streamed there and never read here.
import { computed, ref, watch } from 'vue'
import type { CopyText } from '../../../../Shared/Ports/CopyText'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import SegmentedControl from '../../../../Shared/Ui/Control/SegmentedControl.vue'
import { unwrap } from '../../../../Shared/Kernel/unwrap'
import type { HashClient } from '../../Contract/HashClient'
import { fileSize } from '../../Domain/Hash/fileSize'
import { HASH_LABELS } from '../../Domain/Hash/hashLabels'
import { matchingAlgorithm } from '../../Domain/Hash/matchingAlgorithm'
import { useCopy } from '../ToolPanel/useCopy'
import { useToolDraft } from '../ToolPanel/useToolDraft'

const props = withDefaults(
  defineProps<{
    isCompact?: boolean
    copyText: CopyText
    hashText: HashClient['hashText']
    hashFile: HashClient['hashFile']
  }>(),
  { isCompact: false }
)

type Digests = Readonly<Record<string, string>>

interface PickedFile {
  readonly name: string
  readonly size: number | undefined
  readonly hasFailed: boolean
}

const SOURCES = [
  { id: 'text', label: 'Text' },
  { id: 'file', label: 'File' }
]

const source = ref('text')
const input = useToolDraft('hash.input')
const digests = ref<Digests>({})
const file = ref<PickedFile | null>(null)
const isBusy = ref(false)
const expected = ref('')
const isUpper = ref(false)

async function digestsOf(text: string): Promise<Digests> {
  if (text === '') return {}
  return unwrap(await props.hashText({ text }))
}

watch([input, source], async () => {
  if (source.value !== 'text') return
  file.value = null
  digests.value = await digestsOf(input.value)
})

interface Hashed {
  readonly name: string
  readonly size?: number | undefined
  readonly digests: Digests
}

// Null is a cancelled picker, which changes nothing. No size is a file that could not be read.
function showHashed(hashed: Hashed | null): void {
  if (hashed === null) return
  file.value = { name: hashed.name, size: hashed.size, hasFailed: hashed.size === undefined }
  digests.value = hashed.digests
}

async function pickFile(): Promise<void> {
  isBusy.value = true
  const answer = await props.hashFile({})
  isBusy.value = false
  if (answer.ok) showHashed(answer.value)
  else showHashed({ name: answer.error, digests: {} })
}

const rows = computed(() =>
  Object.entries(HASH_LABELS).flatMap(([algo, label]) => {
    const digest = digests.value[algo]
    if (digest === undefined) return []
    return [{ algo, label, digest: isUpper.value ? digest.toUpperCase() : digest }]
  })
)
const check = computed(() => matchingAlgorithm(expected.value, digests.value))
const matched = computed(() => rows.value.find((row) => row.algo === check.value.algorithm))

const { copied: copiedAlgo, copy } = useCopy((text) => props.copyText(text))
</script>

<template>
  <div class="th tool-panel" :class="{ compact: isCompact }">
    <div class="th-top">
      <SegmentedControl v-model:picked="source" :label="$t('toolHash.of')" :options="SOURCES" />
      <label class="th-chk"
        ><input v-model="isUpper" type="checkbox" /> {{ $t('toolHash.uPPER') }}</label
      >
    </div>

    <textarea
      v-if="source === 'text'"
      v-model="input"
      class="th-in tool-field tool-box"
      :placeholder="$t('toolHash.pasteText')"
      spellcheck="false"
      :aria-label="$t('toolHash.textToHash')"
    ></textarea>

    <div v-else class="th-file">
      <button class="btn btn-sm" :disabled="isBusy" @click="pickFile">
        <AppIcon name="file" /> {{ isBusy ? $t('toolHash.reading') : $t('toolHash.chooseAFile') }}
      </button>
      <span v-if="file" class="th-fname" :class="{ bad: file.hasFailed }">
        {{ file.name }}<span v-if="file.size !== undefined"> · {{ fileSize(file.size) }}</span>
      </span>
    </div>

    <div class="th-compare">
      <input
        v-model="expected"
        class="th-field tool-field tool-field--line"
        spellcheck="false"
        :placeholder="$t('toolHash.pasteTheDigestYouWere')"
        :aria-label="$t('toolHash.expectedDigest')"
      />
      <span v-if="check.isChecked" class="th-verdict" :class="{ ok: matched }">
        <AppIcon :name="matched ? 'check' : 'x'" />
        {{ matched ? `matches ${matched.label}` : $t('toolUuid.noMatch') }}
      </span>
    </div>

    <div v-if="rows.length" class="th-rows">
      <div
        v-for="row in rows"
        :key="row.algo"
        class="th-row"
        :class="{ hit: check.algorithm === row.algo }"
      >
        <span class="th-algo">{{ row.label }}</span>
        <span class="th-digest">{{ row.digest }}</span>
        <button
          class="btn btn-icon btn-icon-xs th-copy"
          :aria-label="$t('toolHash.copyValue', { value: row.label })"
          :data-tip="$t('common.copy')"
          @click="copy(row.digest, row.algo)"
        >
          <AppIcon :name="copiedAlgo === row.algo ? 'check' : 'copy'" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped src="./Styles/ToolHash.css"></style>
