<script setup lang="ts">
// The document actions, and the menu whatever will not fit folds into. Both are
// drawn from one row array (toolbarActions), so a folded action can never say
// something different from its inline twin. Every action is its icon (#144);
// only the primary draws its word, and the label is always the name and the tip.
import { computed, useTemplateRef, watch } from 'vue'
import { FOLD_ORDER, toolbarActions } from '../../../Modules/Comparison/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { usePopover } from '../../../Shared/Ui/Menu/usePopover'
import { useToolbarOverflow } from '../../../Shared/Ui/Toolbar/useToolbarOverflow'
import { useCommands } from '../Command/useCommands'
import { useSettingsStore } from '../Settings/useSettingsStore'

const props = defineProps<{ state: Parameters<typeof toolbarActions>[0] }>()

const { run } = useCommands()
const settings = useSettingsStore()
const group = useTemplateRef<HTMLElement>('group')
// The scrolling row this group shares with the View menu: its clientWidth is
// the budget. The relationship is structural, so it is looked up, not passed.
const host = computed(() => group.value?.closest<HTMLElement>('.options') ?? null)

const rows = computed(() => toolbarActions(props.state))
const TOUR_ANCHOR: Readonly<Record<string, string>> = { 'share-current': 'share', save: 'save' }
// The locale is part of the signature: a language switch changes what every
// control measures without resizing the row, so the ResizeObserver never fires.
const signature = computed(
  () => `${settings.activeLocale}|${rows.value.map((row) => `${row.id}:${row.labelKey}`).join('|')}`
)

const { folded } = useToolbarOverflow(
  { host, group },
  { rows: () => rows.value, order: () => FOLD_ORDER, signature: () => signature.value }
)

const shown = computed(() => rows.value.filter((row) => !folded.value.includes(row.id)))
const hidden = computed(() => rows.value.filter((row) => folded.value.includes(row.id)))

const { open, toggle, onKeydown, backdrop, close } = usePopover()

// Widening the window while the menu is open unmounts its anchor; without this
// the teleported backdrop stayed behind and ate the next click.
watch(
  () => hidden.value.length,
  (count) => {
    if (count === 0) close()
  }
)

function activate(id: string): void {
  close()
  run(id)
}
</script>

<template>
  <div ref="group" class="group actions">
    <button
      v-for="row in shown"
      :key="row.id"
      class="btn btn-sm"
      :class="{
        'btn-primary': row.id === 'save',
        'btn-square': !row.isLabelled,
        active: row.isActive
      }"
      :data-action="row.id"
      :data-tour="TOUR_ANCHOR[row.id]"
      :data-tip="$t(row.tipKey, { mod: MOD })"
      :aria-label="$t(row.labelKey)"
      :disabled="row.isDisabled"
      @click="run(row.id)"
    >
      <AppIcon :name="row.icon" />
      <template v-if="row.isLabelled">{{ $t(row.labelKey) }}</template>
    </button>

    <span v-if="hidden.length" class="anchor" @keydown="onKeydown">
      <button
        class="btn btn-sm btn-square"
        :class="{ active: open }"
        :aria-expanded="open"
        aria-haspopup="true"
        :data-tip="$t('appToolbar.tips.more')"
        :aria-label="$t('appToolbar.more')"
        @click="toggle"
      >
        <AppIcon name="more-horizontal" />
      </button>
      <div v-if="open" class="popover" role="menu">
        <button
          v-for="row in hidden"
          :key="row.id"
          class="popover-row"
          role="menuitem"
          :disabled="row.isDisabled"
          @click="activate(row.id)"
        >
          <AppIcon :name="row.icon" />
          {{ $t(row.labelKey) }}
        </button>
      </div>
    </span>
  </div>
  <Teleport to="body">
    <div
      v-if="open"
      class="popover-backdrop"
      @pointerdown="backdrop.onPointerDown"
      @click="backdrop.onClick"
    />
  </Teleport>
</template>

<style scoped src="./Styles/ToolbarOverflow.css"></style>
