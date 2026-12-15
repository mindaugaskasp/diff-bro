<script setup lang="ts">
import { StartSurface } from '../../../Modules/Comparison/renderer'
import OnboardingSampleChips from '../Onboarding/OnboardingSampleChips.vue'
import { useDiffStore } from './useDiffStore'
import { useSnippetStore } from '../Snippets/useSnippetStore'

const store = useDiffStore()
const snippets = useSnippetStore()

function newSnippet(): void {
  snippets.editingSnippet = { id: null }
}
</script>

<template>
  <StartSurface :store="store" @new-snippet="newSnippet">
    <OnboardingSampleChips />
  </StartSurface>
</template>
