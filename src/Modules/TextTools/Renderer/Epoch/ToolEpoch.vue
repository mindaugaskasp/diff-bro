<script setup lang="ts">
// Both ways: pick a date for its epoch, or read an epoch as ISO, relative and local.
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { CopyText } from '../../../../Shared/Ports/CopyText'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import SegmentedControl from '../../../../Shared/Ui/Control/SegmentedControl.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import { epochRows } from '../../Domain/Epoch/epochRows'
import type { EpochUnit } from '../../Domain/Epoch/EpochUnit'
import { nowEpoch } from '../../Domain/Epoch/nowEpoch'
import { nowLocalInput } from '../../Domain/Epoch/nowLocalInput'
import { pickToEpoch } from '../../Domain/Epoch/pickToEpoch'
import type { TimeZone } from '../../Domain/Epoch/TimeZone'
import { useCopy } from '../ToolPanel/useCopy'
import { useToolDraft } from '../ToolPanel/useToolDraft'

const props = withDefaults(defineProps<{ isCompact?: boolean; copyText: CopyText }>(), {
  isCompact: false
})

const TICK_MS = 1000
const UNITS: { id: EpochUnit; label: string }[] = [
  { id: 'seconds', label: t('toolEpoch.seconds') },
  { id: 'millis', label: t('toolEpoch.milliseconds') }
]
const ZONES: { id: TimeZone; label: string }[] = [
  { id: 'UTC', label: 'UTC' },
  { id: 'Local', label: 'Local' }
]

const unit = ref<EpochUnit>('seconds')
const zone = ref<TimeZone>('UTC')
const picked = ref('')
const epochInput = useToolDraft('epoch.input')

const live = ref(nowEpoch(unit.value))
const tick = (): void => {
  live.value = nowEpoch(unit.value)
}
const timer = setInterval(tick, TICK_MS)
watch(unit, tick)
onBeforeUnmount(() => {
  clearInterval(timer)
})

const pickedEpoch = computed(() =>
  pickToEpoch(picked.value, { unit: unit.value, zone: zone.value })
)
const rows = computed(() => epochRows(epochInput.value, unit.value))

// The field shows "YYYY-MM-DD HH:MM"; the calendar and Now both fill it from
// the native form, which has a T.
const pickNow = (): void => {
  picked.value = nowLocalInput(zone.value).replace('T', ' ')
}
const onCalendarPick = (changed: Event): void => {
  const field = changed.target
  if (field instanceof HTMLInputElement && field.value !== '') {
    picked.value = field.value.replace('T', ' ')
  }
}

const { copied, copyMarked } = useCopy((text) => props.copyText(text))
</script>

<template>
  <div class="te tool-panel" :class="{ compact: isCompact }">
    <div class="te-now">
      <span class="te-now-l"
        ><AppIcon name="clock" class="te-tick" /> {{ $t('toolEpoch.now') }}</span
      >
      <button
        class="te-now-v"
        :data-tip="$t('toolEpoch.copyValue', { value: live })"
        @click="copyMarked(live)"
      >
        {{ live }}
      </button>
    </div>

    <div class="te-controls">
      <SegmentedControl v-model:picked="unit" :label="$t('toolEpoch.unit')" :options="UNITS" />
      <SegmentedControl
        v-model:picked="zone"
        :label="$t('toolEpoch.pickedTime')"
        :options="ZONES"
      />
    </div>

    <div class="te-lanes tool-box">
      <section class="te-lane">
        <span class="te-lane-k tool-label"
          ><AppIcon name="calendar" /> {{ $t('toolEpoch.dateEpoch') }}</span
        >
        <div class="te-in-row">
          <input
            v-model="picked"
            type="text"
            class="te-input tool-field tool-field--line"
            :placeholder="$t('toolEpoch.yYYYMMDDHHMM')"
            spellcheck="false"
            :aria-label="$t('toolEpoch.dateAndTimeAsYYYY')"
          />
          <span class="te-cal" :title="$t('toolEpoch.pickFromACalendar')">
            <AppIcon name="calendar" class="te-cal-ico" />
            <input
              type="datetime-local"
              class="te-cal-native"
              tabindex="-1"
              :aria-label="$t('toolEpoch.pickFromACalendar')"
              @input="onCalendarPick"
            />
          </span>
          <button class="btn btn-sm" @click="pickNow">{{ $t('toolEpoch.now') }}</button>
        </div>
        <div class="te-out tool-out">
          <span class="te-out-v tool-out-value">{{ pickedEpoch || '—' }}</span>
          <button
            v-if="pickedEpoch"
            class="btn btn-icon btn-icon-xs te-copy"
            :aria-label="$t('toolEpoch.copyEpoch')"
            :data-tip="$t('common.copy')"
            @click="copyMarked(pickedEpoch)"
          >
            <AppIcon :name="copied === pickedEpoch ? 'check' : 'copy'" />
          </button>
        </div>
      </section>

      <section class="te-lane">
        <span class="te-lane-k tool-label">{{ $t('toolEpoch.epochDate') }}</span>
        <input
          v-model="epochInput"
          type="text"
          inputmode="numeric"
          class="te-input tool-field tool-field--line"
          placeholder="1753905600"
          :aria-label="$t('toolEpoch.unixTimestamp')"
        />
        <div v-if="rows.length" class="te-rows">
          <div v-for="r in rows" :key="r.key" class="te-res">
            <span class="te-res-k">{{ r.key }}</span>
            <span class="te-res-v">{{ r.text }}</span>
            <button
              class="btn btn-icon btn-icon-xs te-copy"
              :aria-label="$t('common.copy')"
              @click="copyMarked(r.text)"
            >
              <AppIcon :name="copied === r.text ? 'check' : 'copy'" />
            </button>
          </div>
        </div>
        <p v-else-if="epochInput" class="te-hint">{{ $t('toolEpoch.enterUnix') }} {{ unit }}</p>
      </section>
    </div>
  </div>
</template>

<style scoped src="./Styles/ToolEpoch.css"></style>
