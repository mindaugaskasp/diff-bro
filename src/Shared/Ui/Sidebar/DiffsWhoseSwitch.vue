<script setup lang="ts">
// Drawn as tabs, but two pressed buttons: tab semantics would promise
// arrow-key roving.
defineProps<{ mine: number; received: number }>()
const whose = defineModel<string>('whose', { required: true })
</script>

<template>
  <span class="whose" role="group" :aria-label="$t('diffsPanel.whose')">
    <button
      type="button"
      class="whose-opt"
      :class="{ on: whose === 'mine' }"
      :aria-pressed="whose === 'mine'"
      @click="whose = 'mine'"
    >
      {{ $t('diffsPanel.mine') }} <span class="count-chip">{{ mine }}</span>
    </button>
    <button
      type="button"
      class="whose-opt"
      :class="{ on: whose === 'received' }"
      :aria-pressed="whose === 'received'"
      @click="whose = 'received'"
    >
      {{ $t('diffsPanel.received') }} <span class="count-chip">{{ received }}</span>
    </button>
  </span>
</template>

<style scoped src="./Styles/DiffsWhoseSwitch.css"></style>
