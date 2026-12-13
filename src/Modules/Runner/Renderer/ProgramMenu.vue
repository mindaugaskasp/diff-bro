<script setup lang="ts">
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { FoundProgram } from '../Domain/Program/foundPrograms'

defineProps<{ programs: readonly FoundProgram[]; canFindAgain?: boolean }>()
defineEmits<{ choose: [index: number]; findAgain: [] }>()
</script>

<template>
  <div class="popover program-menu" role="menu" :aria-label="$t('runner.settings.found')">
    <button
      v-for="program in programs"
      :key="program.path"
      type="button"
      class="popover-row"
      role="menuitemradio"
      :aria-checked="program.isCurrent"
      @click="$emit('choose', program.index)"
    >
      <AppIcon class="mark" :class="{ 'is-current': program.isCurrent }" name="check" />
      <span class="version">{{ program.version }}</span>
      <span class="path">{{ program.path }}</span>
    </button>
    <div v-if="programs.length && canFindAgain" class="sep" />
    <button
      v-if="canFindAgain"
      type="button"
      class="popover-row"
      role="menuitem"
      @click="$emit('findAgain')"
    >
      {{ $t('runner.settings.findAgain') }}
    </button>
  </div>
</template>

<style scoped src="./Styles/ProgramMenu.css"></style>
