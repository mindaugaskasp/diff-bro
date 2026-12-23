<script setup lang="ts">
// Decodes the header and the payload and reads the time claims. Decode only:
// the signature is never verified.
import { computed } from 'vue'
import type { CopyText } from '../../../../Shared/Ports/CopyText'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { jwtClaims } from '../../Domain/Jwt/jwtClaims'
import { offerToolOutput } from '../ToolPanel/offerToolOutput'
import { parseJwt } from './parseJwt'
import { useCopy } from '../ToolPanel/useCopy'
import { useToolDraft } from '../ToolPanel/useToolDraft'

const props = withDefaults(defineProps<{ isCompact?: boolean; copyText: CopyText }>(), {
  isCompact: false
})

const INDENT = 2

const input = useToolDraft('jwt.input')
const isEmpty = computed(() => input.value.trim() === '')
const parsed = computed(() => parseJwt(input.value))
const error = computed(() => ('error' in parsed.value ? parsed.value.error : ''))
const parts = computed(() => (isEmpty.value || 'error' in parsed.value ? null : parsed.value))
const claims = computed(() => parts.value && jwtClaims(parts.value.header, parts.value.payload))
const hasExpiry = computed(() => {
  const payload = parts.value?.payload
  if (typeof payload !== 'object' || payload === null) return false
  return typeof Reflect.get(payload, 'exp') === 'number'
})
const jsonOf = (part: unknown): string => (parts.value ? JSON.stringify(part, null, INDENT) : '')
const headerJson = computed(() => jsonOf(parts.value?.header))
const payloadJson = computed(() => jsonOf(parts.value?.payload))

const { copied, copyMarked } = useCopy((text) => props.copyText(text))

offerToolOutput(
  () => payloadJson.value,
  () => 'json'
)
</script>

<template>
  <div class="tj tool-panel" :class="{ compact: isCompact }">
    <textarea
      v-model="input"
      class="tj-in tool-field tool-box"
      :placeholder="$t('toolJwt.pasteAJWTHeaderPayload')"
      spellcheck="false"
      :aria-label="$t('toolJwt.jWT')"
    ></textarea>

    <p v-if="!isEmpty && error" class="tj-err">{{ error }}</p>

    <template v-else-if="claims">
      <div class="tj-summary">
        <span class="tj-badge">{{ claims.alg }}</span>
        <span v-if="hasExpiry" class="tj-pill" :class="{ bad: claims.isExpired }">
          <AppIcon :name="claims.isExpired ? 'x' : 'check'" />
          {{ claims.isExpired ? $t('toolJwt.expired') : $t('toolJwt.notExpired') }}
        </span>
        <span v-if="claims.isNotYetValid" class="tj-pill bad">{{ $t('toolJwt.notYetValid') }}</span>
      </div>

      <div v-if="claims.rows.length" class="tj-claims">
        <div v-for="r in claims.rows" :key="r.key" class="tj-claim">
          <span class="tj-ck">{{ r.key }}</span>
          <span class="tj-cv">{{ r.epoch }}</span>
          <span class="tj-cn">{{ r.relative }} · {{ r.when }}</span>
        </div>
      </div>

      <div class="tj-pair tool-box">
        <div class="tj-block tool-block tool-box--titled">
          <div class="tj-bh tool-head">
            {{ $t('toolJwt.header') }}
            <button
              class="btn btn-icon btn-icon-xs tj-copy"
              :aria-label="$t('toolJwt.copyHeader')"
              :data-tip="$t('common.copy')"
              @click="copyMarked(headerJson)"
            >
              <AppIcon :name="copied === headerJson ? 'check' : 'copy'" />
            </button>
          </div>
          <pre class="tj-json tool-text">{{ headerJson }}</pre>
        </div>

        <div class="tj-block tool-block tool-box--titled">
          <div class="tj-bh tool-head">
            {{ $t('toolJwt.payload') }}
            <button
              class="btn btn-icon btn-icon-xs tj-copy"
              :aria-label="$t('toolJwt.copyPayload')"
              :data-tip="$t('common.copy')"
              @click="copyMarked(payloadJson)"
            >
              <AppIcon :name="copied === payloadJson ? 'check' : 'copy'" />
            </button>
          </div>
          <pre class="tj-json tool-text">{{ payloadJson }}</pre>
        </div>
      </div>

      <p class="tj-note"><AppIcon name="unlock" /> {{ $t('toolJwt.theSignatureIsnTVerified') }}</p>
    </template>
  </div>
</template>

<style scoped src="./Styles/ToolJwt.css"></style>
