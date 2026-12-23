<script setup lang="ts">
// Paste-compare with partial paste: each side is a textarea or a loaded file,
// independently. Each pane captures its own drop.
import { onMounted, ref } from 'vue'
import { MAX_SIDE_NAME } from '../../../Modules/Comparison/renderer'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { useSubmitChord } from '../../../Shared/Ui/Keyboard/useSubmitChord'
import { useDiffStore } from './useDiffStore'
import { useFileTextDrop } from '../Drop/useFileTextDrop'

const store = useDiffStore()
const root = ref<HTMLElement | null>(null)
onMounted(() => {
  root.value?.querySelector('textarea')?.focus()
})

const { onKeydown } = useSubmitChord({
  submit: () => {
    store.comparePasted()
  },
  canSubmit: () => store.canComparePasted()
})

const leftDrop = useFileTextDrop((content, name, path) => {
  store.receivePasteFile('left', { name: name ?? '', content, path })
})
const rightDrop = useFileTextDrop((content, name, path) => {
  store.receivePasteFile('right', { name: name ?? '', content, path })
})
</script>

<template>
  <div ref="root" class="paste" @keydown="onKeydown">
    <div class="panes">
      <div
        class="pane-col"
        @dragover.capture.prevent.stop
        @drop.capture.prevent.stop="leftDrop.onDropFile"
      >
        <div class="pane-head">
          <span class="pane-label">{{ $t('pasteInput.original') }}</span>
          <template v-if="store.pasteLeftFile">
            <span class="file-name" :title="store.pasteLeftFile.name"
              ><AppIcon name="file" /> {{ store.pasteLeftFile.name }}</span
            >
            <button class="btn btn-sm" @click="store.clearPasteFile('left')">
              {{ $t('pasteInput.useText') }}
            </button>
          </template>
          <template v-else>
            <input
              v-model="store.pasteLeftName"
              class="side-name"
              type="text"
              spellcheck="false"
              :maxlength="MAX_SIDE_NAME"
              :placeholder="$t('pasteInput.nameThisSide')"
              :data-tip="$t('pasteInput.sideNameTipLeft')"
              :aria-label="$t('pasteInput.nameLeftSide')"
            />
            <button class="btn btn-sm" @click="store.pastePickFile('left')">
              {{ $t('pasteInput.loadFile') }}
            </button>
          </template>
        </div>
        <textarea
          v-if="!store.pasteLeftFile"
          v-model="store.pasteLeft"
          class="pane"
          :placeholder="$t('pasteInput.pasteOriginalTextHereOr')"
          :aria-label="$t('pasteInput.original')"
          spellcheck="false"
        ></textarea>
        <pre v-else class="pane file-view">{{ store.pasteLeftFile.content }}</pre>
      </div>

      <div
        class="pane-col"
        @dragover.capture.prevent.stop
        @drop.capture.prevent.stop="rightDrop.onDropFile"
      >
        <div class="pane-head">
          <span class="pane-label">{{ $t('pasteInput.changed') }}</span>
          <template v-if="store.pasteRightFile">
            <span class="file-name" :title="store.pasteRightFile.name"
              ><AppIcon name="file" /> {{ store.pasteRightFile.name }}</span
            >
            <button class="btn btn-sm" @click="store.clearPasteFile('right')">
              {{ $t('pasteInput.useText') }}
            </button>
          </template>
          <template v-else>
            <input
              v-model="store.pasteRightName"
              class="side-name"
              type="text"
              spellcheck="false"
              :maxlength="MAX_SIDE_NAME"
              :placeholder="$t('pasteInput.nameThisSide')"
              :data-tip="$t('pasteInput.sideNameTipRight')"
              :aria-label="$t('pasteInput.nameRightSide')"
            />
            <button class="btn btn-sm" @click="store.pastePickFile('right')">
              {{ $t('pasteInput.loadFile') }}
            </button>
          </template>
        </div>
        <textarea
          v-if="!store.pasteRightFile"
          v-model="store.pasteRight"
          class="pane"
          :placeholder="$t('pasteInput.pasteChangedTextHereOr')"
          :aria-label="$t('pasteInput.changed')"
          spellcheck="false"
        ></textarea>
        <pre v-else class="pane file-view">{{ store.pasteRightFile.content }}</pre>
      </div>
    </div>
    <div class="actions dialog-actions">
      <button class="btn btn-ghost" @click="store.togglePasteMode">
        {{ $t('common.cancel') }}
      </button>
      <button
        class="btn btn-primary"
        :disabled="!store.canComparePasted()"
        :data-tip="$t('pasteInput.compareTip', { mod: MOD })"
        @click="store.comparePasted"
      >
        {{ $t('pasteInput.compare') }}
      </button>
    </div>
  </div>
</template>

<style scoped src="./Styles/PasteInput.css"></style>
