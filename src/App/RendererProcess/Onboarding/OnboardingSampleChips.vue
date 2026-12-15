<script setup lang="ts">
import { SampleFileChips } from '../../../Modules/Onboarding/renderer'
import { setSampleDragPayload } from '../../../Modules/Snippets/renderer'
import { useOnboardingStore } from './useOnboardingStore'

const tour = useOnboardingStore()
const onDrag = (transfer: DataTransfer | null): void => {
  if (transfer) setSampleDragPayload(transfer)
}
</script>

<template>
  <SampleFileChips :tour="tour" @drag="onDrag" />
</template>
