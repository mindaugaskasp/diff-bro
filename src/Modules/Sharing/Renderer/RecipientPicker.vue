<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { PickerModel } from './PickerModel'
import { vFocus } from '../../../Shared/Ui/Focus/vFocus'

// The recipient list at scale. Only the rows filter: who is picked sits above
// them and ignores the query, or picking someone and then searching would
// seal for a person no longer on screen.
const props = withDefaults(
  defineProps<{
    picker: PickerModel
    hasEmailFilter?: boolean
    // Who is on the network, or null when sharing on it is off.
    reachable?: ReadonlySet<string> | null
    // Only people nearby: no one to search, pick or count yet.
    isBare?: boolean
  }>(),
  { hasEmailFilter: false, reachable: null, isBare: false }
)
const emit = defineEmits<{ submit: []; close: []; add: [] }>()

const isUnreachable = (fingerprint: string): boolean =>
  props.reachable !== null && !props.reachable.has(fingerprint)

const query = computed({
  get: () => props.picker.query.value,
  set: (typed: string) => {
    props.picker.setQuery(typed)
  }
})

function pressKey(event: KeyboardEvent): void {
  const reactions = {
    onSubmit: (): void => {
      emit('submit')
    },
    onClose: (): void => {
      emit('close')
    }
  }
  if (props.picker.isKeyConsumed(event, reactions)) event.preventDefault()
}

// The rows keep the height they had before any query, capped at what fits,
// so filtering never resizes the dialog under the pointer.
const MAX_VISIBLE_ROWS = 8
const reservedRows = computed(() => Math.min(props.picker.total.value, MAX_VISIBLE_ROWS))
</script>

<template>
  <div class="picker">
    <div v-if="!isBare" class="filterbar">
      <span class="field-search">
        <AppIcon name="search" />
        <input
          v-model="query"
          v-focus
          type="search"
          :placeholder="$t('share.recipientPicker.searchRecipients')"
          spellcheck="false"
          :aria-label="$t('share.recipientPicker.searchRecipients2')"
          @keydown="pressKey"
        />
        <button
          v-if="picker.query.value"
          type="button"
          :aria-label="$t('share.recipientPicker.clearSearch')"
          @click="picker.setQuery('')"
        >
          <AppIcon name="x" />
        </button>
      </span>
      <button
        v-if="hasEmailFilter"
        type="button"
        class="btn btn-sm"
        :class="{ active: picker.isEmailOnly.value }"
        :data-tip="$t('share.recipientPicker.showOnlyRecipientsWithAn')"
        @click="picker.setEmailOnly(!picker.isEmailOnly.value)"
      >
        {{ $t('share.recipientPicker.withAnAddress') }}
      </button>
    </div>

    <ul v-if="!isBare" class="picked">
      <li v-for="chosen in picker.picked.value" :key="chosen.fingerprint">
        <button
          type="button"
          class="chip"
          :data-tip="$t('recipientPicker.removeTip', { name: chosen.label })"
          @click="picker.toggle(chosen.fingerprint)"
        >
          <span class="chip-name">{{ chosen.label }}</span>
          <AppIcon name="x" />
        </button>
      </li>
    </ul>

    <div class="dialog-scroller rows" :style="{ '--reserved-rows': reservedRows }">
      <p v-if="!isBare && !picker.visible.value.length" class="empty">
        {{
          picker.query.value
            ? $t('recipientPicker.noMatches', { query: picker.query.value })
            : $t('share.recipientPicker.noneHaveEmail')
        }}
      </p>
      <ul v-else class="recipients">
        <li v-for="(row, index) in picker.visible.value" :key="row.fingerprint">
          <label
            class="recipient"
            :class="{
              active: picker.activeIndex.value === index,
              off: isUnreachable(row.fingerprint)
            }"
          >
            <input
              type="checkbox"
              :checked="picker.selected.value.includes(row.fingerprint)"
              :disabled="isUnreachable(row.fingerprint)"
              @change="picker.toggle(row.fingerprint)"
            />
            <span class="rc-name">{{ row.label }}</span>
            <span v-if="row.email" class="rc-mail">{{ row.email }}</span>
            <span v-else class="rc-mail none">{{ $t('share.recipientPicker.noAddress') }}</span>
            <span v-if="reachable" class="rc-net" :class="{ on: !isUnreachable(row.fingerprint) }">
              {{
                $t(
                  isUnreachable(row.fingerprint) ? 'lan.share.notOnNetwork' : 'lan.share.onNetwork'
                )
              }}
            </span>
          </label>
        </li>
      </ul>
      <slot />
    </div>

    <div v-if="!isBare" class="listfoot">
      <span v-if="picker.isFiltered.value">
        {{
          $t('share.recipientPicker.visibleOfTotal', {
            shown: picker.visible.value.length,
            total: picker.total.value
          })
        }}
      </span>
      <span v-else>{{ $t('share.recipientPicker.keyCount', picker.total.value) }}</span>
      <span class="spacer" />
      <button type="button" class="btn btn-sm" @click="emit('add')">
        {{ $t('share.recipientPicker.addRecipient') }}
      </button>
    </div>
  </div>
</template>

<style scoped src="./Styles/RecipientPicker.css"></style>
