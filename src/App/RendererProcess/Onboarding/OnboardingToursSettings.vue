<script setup lang="ts">
import { ToursSettings } from '../../../Modules/Onboarding/renderer'
import { useOnboardingStore } from './useOnboardingStore'

const tour = useOnboardingStore()
const emit = defineEmits<{ take: [id: string] }>()
</script>

<template>
  <ToursSettings :tour="tour" @take="emit('take', $event)" />
</template>
