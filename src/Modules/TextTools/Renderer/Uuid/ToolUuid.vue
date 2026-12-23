<script setup lang="ts">
// Generate v1, v4, v6 and v7, or a deterministic v5 from a namespace and a name;
// inspect a pasted UUID and copy it in any case and form.
import { computed, ref, watch } from 'vue'
import type { CopyText } from '../../../../Shared/Ports/CopyText'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import SegmentedControl from '../../../../Shared/Ui/Control/SegmentedControl.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { describeUuid } from '../../Domain/Uuid/describeUuid'
import { type UuidChoices, formatUuid } from '../../Domain/Uuid/formatUuid'
import { toCanonicalUuid } from '../../Domain/Uuid/toCanonicalUuid'
import { UUID_NAMESPACES } from '../../Domain/Uuid/uuidNamespaces'
import { offerToolOutput } from '../ToolPanel/offerToolOutput'
import { useCopy } from '../ToolPanel/useCopy'
import { uuidV1 } from './uuidV1'
import { uuidV4 } from './uuidV4'
import { uuidV5 } from './uuidV5'
import { uuidV6 } from './uuidV6'
import { uuidV7 } from './uuidV7'

const props = withDefaults(defineProps<{ isCompact?: boolean; copyText: CopyText }>(), {
  isCompact: false
})

type Form = NonNullable<UuidChoices['form']>
type Version = 'v1' | 'v4' | 'v5' | 'v6' | 'v7'

const VERSIONS = (['v1', 'v4', 'v5', 'v6', 'v7'] as const).map((id) => ({ id, label: id }))
const CASES = [
  { id: 'lower', label: t('toolUuid.lower') },
  { id: 'upper', label: t('toolUuid.upper') }
]
const FORMS: { id: Form; label: string }[] = [
  { id: 'canonical', label: t('toolUuid.canonical') },
  { id: 'hex', label: '32-hex' },
  { id: 'urn', label: t('toolUuid.urn') },
  { id: 'braced', label: '{ }' }
]
const NAMESPACES = Object.entries(UUID_NAMESPACES).map(([name, uuid]) => ({ name, uuid }))

const version = ref<Version>('v4')
const namespace = ref<string>(UUID_NAMESPACES.DNS)
const name = ref('')
const GENERATORS: Readonly<Record<Exclude<Version, 'v5'>, () => string>> = {
  v1: uuidV1,
  v4: uuidV4,
  v6: uuidV6,
  v7: uuidV7
}
const uuid = ref('')
const letterCase = ref('lower')
const form = ref<Form>('canonical')
const isV5 = computed(() => version.value === 'v5')

async function generate(): Promise<void> {
  const picked = version.value
  uuid.value = picked === 'v5' ? await uuidV5(namespace.value, name.value) : GENERATORS[picked]()
}
// Only v5 shows a namespace and a name, so only v5 is remade as they change.
watch([version, namespace, name], () => void generate(), { immediate: true })

// Any pasted form is made canonical first, so the output form converts both ways.
const canonical = computed(() => toCanonicalUuid(uuid.value))
const display = computed(() =>
  canonical.value === ''
    ? ''
    : formatUuid(canonical.value, { form: form.value, isUpper: letterCase.value === 'upper' })
)
const traits = computed(() => (canonical.value === '' ? null : describeUuid(canonical.value)))

// v5 is a one-way hash, so it cannot be reversed to a name, but a candidate can
// be checked against what this namespace and name produce.
const verify = ref('')
const isVerified = computed(() => {
  const candidate = toCanonicalUuid(verify.value)
  return candidate === '' ? null : candidate === canonical.value
})

const { copied, copy } = useCopy((text) => props.copyText(text))

offerToolOutput(
  () => display.value,
  () => 'plaintext'
)
</script>

<template>
  <div class="tu tool-panel" :class="{ compact: isCompact }">
    <div class="tu-top">
      <SegmentedControl
        v-model:picked="version"
        :label="$t('toolUuid.version')"
        :options="VERSIONS"
      />
      <button v-if="!isV5" class="btn btn-sm" @click="generate">
        <AppIcon name="plus" /> {{ $t('toolUuid.new') }}
      </button>
    </div>

    <div v-if="isV5" class="tu-v5">
      <div class="tu-chips">
        <button
          v-for="known in NAMESPACES"
          :key="known.name"
          class="tu-chip"
          :class="{ on: namespace === known.uuid }"
          @click="namespace = known.uuid"
        >
          {{ known.name }}
        </button>
      </div>
      <input
        v-model="namespace"
        class="tu-in tool-field tool-field--line tu-mono"
        spellcheck="false"
        :aria-label="$t('toolUuid.namespaceUUID')"
      />
      <input
        v-model="name"
        class="tu-in tool-field tool-field--line tool-field--prose"
        :placeholder="$t('toolUuid.nameEGExampleCom')"
        spellcheck="false"
        :aria-label="$t('toolUuid.name')"
      />
      <div class="tu-verify">
        <input
          v-model="verify"
          class="tu-in tool-field tool-field--line tu-mono"
          spellcheck="false"
          :placeholder="$t('toolUuid.verifyAUUIDAgainstThis')"
          :aria-label="$t('toolUuid.verifyUUID')"
        />
        <span v-if="isVerified !== null" class="tu-match" :class="{ ok: isVerified }">
          <AppIcon :name="isVerified ? 'check' : 'x'" />
          {{ isVerified ? $t('toolUuid.match') : $t('toolUuid.noMatch') }}
        </span>
      </div>
    </div>

    <div class="tu-lane">
      <span class="tu-k tool-label">
        {{ $t('toolUuid.uUID') }}
        <span v-if="traits" class="tu-badge">{{
          $t('toolUuid.versionVariant', { version: traits.version, variant: traits.variant })
        }}</span>
      </span>
      <input
        v-model="uuid"
        class="tu-in tool-field tool-field--line tu-mono"
        spellcheck="false"
        :placeholder="$t('toolUuid.pasteOrGenerate')"
        :aria-label="$t('toolUuid.uUID')"
      />
    </div>

    <div class="tu-opts">
      <SegmentedControl v-model:picked="letterCase" :label="$t('toolUuid.case')" :options="CASES" />
      <SegmentedControl v-model:picked="form" :label="$t('toolUuid.form')" :options="FORMS" />
    </div>

    <div class="tu-out tool-out tool-box">
      <span class="tu-mono tu-out-v tool-out-value">{{ display || '—' }}</span>
      <button
        v-if="display"
        class="btn btn-icon btn-icon-xs tu-copy"
        :aria-label="$t('common.copy')"
        :data-tip="$t('common.copy')"
        @click="copy(display)"
      >
        <AppIcon :name="copied ? 'check' : 'copy'" />
      </button>
    </div>
  </div>
</template>

<style scoped src="./Styles/ToolUuid.css"></style>
