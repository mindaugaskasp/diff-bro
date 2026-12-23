<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import SettingToggle from '../../../Shared/Ui/Control/SettingToggle.vue'
import type { Language } from '../Domain/Language/Language'
import { LANGUAGE_LABEL_KEYS } from '../Domain/Language/languageLabelKeys'
import ProgramMenu from './ProgramMenu.vue'
import type { RunnerStore } from './RunnerStore'
import { useProgramField } from './useProgramField'
import { useStopAfter } from './useStopAfter'

const props = defineProps<{ store: RunnerStore; language: Language }>()

// Keys, resolved at each use: a sentence resolved once would freeze the locale.
const ERROR_KEYS: ReadonlyMap<string, string> = new Map([
  ['not-that-language', 'runner.settings.notThatLanguage'],
  ['not-absolute', 'runner.settings.notAbsolute'],
  ['not-a-program', 'runner.settings.notAProgram'],
  ['none-found', 'runner.settings.noneFound']
])

const labelKey = LANGUAGE_LABEL_KEYS[props.language]
const status = computed(() => props.store.status?.[props.language] ?? null)
const isOn = computed(() => status.value?.isEnabled === true)
const errorKey = computed(() => ERROR_KEYS.get(props.store.errorFor(props.language) ?? '') ?? null)
const isRedetected = computed(() => props.store.noticeFor(props.language) === 'redetected')
const field = { store: props.store, language: props.language, status }
const { draft, version, programs, canFindAgain, menu, submit, choose, findAgain, browse } =
  useProgramField(field)
const { open: isMenuOpen, toggle: toggleMenu, onKeydown: onMenuKeydown, backdrop } = menu
const stopAfter = useStopAfter(field)

// The box ticks itself on click, and a cancelled enable has to untick it.
const toggleRemountKey = ref(0)
async function toggle(isTurningOn: boolean): Promise<void> {
  await (isTurningOn ? props.store.enable(props.language) : props.store.disable(props.language))
  toggleRemountKey.value += 1
}
</script>

<template>
  <div class="lang-row" :class="{ 'is-off': !isOn }">
    <SettingToggle :key="toggleRemountKey" :is-checked="isOn" @change="toggle">
      {{ $t(labelKey) }}
    </SettingToggle>
    <template v-if="isOn">
      <div class="lang-field field-shell anchor" @keydown="onMenuKeydown">
        <input
          v-model="draft"
          class="lang-path field-bare"
          type="text"
          spellcheck="false"
          :aria-label="$t('runner.settings.typedPath')"
          @keydown.enter.prevent="submit"
        />
        <span v-if="version" class="lang-version">{{ version }}</span>
        <button
          type="button"
          class="btn btn-icon btn-icon-xs lang-chevron"
          aria-haspopup="menu"
          :aria-expanded="isMenuOpen"
          :aria-label="$t('runner.settings.found')"
          :data-tip="$t('runner.settings.found')"
          @click="toggleMenu"
        >
          <AppIcon name="chevron-down" />
        </button>
        <ProgramMenu
          v-if="isMenuOpen"
          :programs="programs"
          :can-find-again="canFindAgain"
          @choose="choose"
          @find-again="findAgain"
        />
      </div>
      <button type="button" class="btn lang-browse" @click="browse">
        {{ $t('runner.settings.browse') }}
      </button>
      <i18n-t keypath="runner.settings.stopAfter" tag="label" class="lang-limit">
        <template #minutes>
          <input
            class="lang-minutes"
            type="number"
            min="0"
            step="1"
            :value="stopAfter.minutes.value"
            :data-tip="$t('runner.settings.noLimitTip')"
            @change="stopAfter.commit"
          />
        </template>
      </i18n-t>
    </template>
    <p v-if="errorKey" class="lang-message" role="alert">
      {{ $t(errorKey, { language: $t(labelKey) }) }}
    </p>
    <p v-else-if="isRedetected" class="lang-message" role="status">
      {{ $t('runner.settings.redetected') }}
    </p>
    <div
      v-if="isMenuOpen"
      class="popover-backdrop"
      @pointerdown="backdrop.onPointerDown"
      @click="backdrop.onClick"
    />
  </div>
</template>

<style scoped src="./Styles/LanguageRow.css"></style>
