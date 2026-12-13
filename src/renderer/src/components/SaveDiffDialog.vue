<script setup>
import { t } from '../../../Shared/Ui/t'
import { computed, nextTick, ref, onMounted } from 'vue'
import { useDiffStore } from '../../../App/Renderer/useDiffStore'
import { TTL_OPTIONS } from '../../../App/Renderer/vaultViews'
import { useSnippetStore } from '../../../App/Renderer/useSnippetStore'
import { useTabsStore } from '../../../App/Renderer/useTabsStore'
import { useSaveDiffTarget } from '../../../App/Renderer/useSaveDiffTarget'
import DialogShell from '../../../Shared/Ui/DialogShell.vue'
import { TagChipsField } from '../../../Modules/Snippets/renderer'
import { useShareStore } from '../../../App/Renderer/useShareStore'

const diff = useDiffStore()
const share = useShareStore()
const snippets = useSnippetStore()
const tabs = useTabsStore()
// A comparison already in the vault is rewritten, not saved a second time.
const { isUpdate, initial, commit } = useSaveDiffTarget()

// Read before the tag field mounts: it takes its chips from `initial` once.
const start = initial()
const name = ref(start.name)
// Secure = auto-expiring (the app's default). Off keeps the diff indefinitely.
const secure = ref(start.secure)
const ttl = ref(start.ttl)
const startTags = start.tags
const nameInput = ref(null)
const tagField = ref(null)

onMounted(async () => {
  nameInput.value?.focus()
  await nextTick()
  nameInput.value?.select()
})

async function save() {
  // Saving from paste mode also runs the comparison, so the user lands on the diff.
  const wasPaste = diff.mode === 'paste'
  // Persist any new tags' colors so the chip color the user saw sticks.
  const userTags = tagField.value ? [...tagField.value.tags] : []
  if (userTags.length) snippets.registerTags(userTags, tagField.value.newColors())

  // "Share" flow: don't persist yet — capture the draft and go to the recipient
  // picker. The local copy + sealed file are written together only when the share
  // completes (diffStore.shareTo), so cancelling anywhere leaves nothing behind.
  if (share.isSavingToShare) {
    share.isSavingToShare = false
    diff.showSaveDialog = false
    share.beginDraft({
      name: name.value.trim(),
      ttlHours: secure.value ? ttl.value : null,
      snapshot: diff.snapshot(),
      tags: userTags
    })
    return
  }

  const id = await commit({
    name: name.value.trim(),
    ttlHours: secure.value ? ttl.value : null,
    snapshot: diff.snapshot(),
    tags: userTags
  })
  diff.showSaveDialog = false
  // null id means the vault key couldn't be unlocked — nothing was saved.
  if (!id) {
    diff.replaceAfterSave = null
    diff.pickAfterSave = null
    diff.showNotice(t('saveDiffDialog.keyLocked'))
    return
  }
  // The tab and the entry are now the same comparison, so the tab takes the
  // name that was just saved and links to it.
  if (tabs.activeTab) {
    tabs.activeTab.entryId = id
    tabs.rename(tabs.activeId, name.value.trim())
  }
  await diff.finishSave(wasPaste, secure.value ? ttl.value : null)
}

// An update rewrites the diff this tab already is; a save makes a new one.
const dialogTitle = computed(() => {
  if (share.isSavingToShare) return t('saveDiffDialog.shareStepOne')
  return isUpdate.value ? t('saveDiffDialog.updateDiff') : t('saveDiffDialog.saveDiff')
})
const submitLabel = computed(() => {
  if (share.isSavingToShare) return t('saveDiffDialog.nextChooseRecipient')
  return isUpdate.value ? 'Update' : 'Save'
})

function cancel() {
  diff.showSaveDialog = false
  share.isSavingToShare = false
  // Cancelling the save abandons a pending "save-then-replace/pick" too.
  diff.replaceAfterSave = null
  diff.pickAfterSave = null
}
</script>

<template>
  <DialogShell width="340px" :title="dialogTitle" @close="cancel">
    <form class="dialog-form" @submit.prevent="save">
      <label>
        {{ $t('saveDiffDialog.name') }}
        <input ref="nameInput" v-model="name" type="text" spellcheck="false" />
      </label>
      <TagChipsField ref="tagField" :store="snippets" :initial="startTags" />
      <label class="toggle">
        <input v-model="secure" type="checkbox" />
        <i18n-t keypath="saveDiffDialog.secureHint" tag="span">
          <template #label
            ><strong>{{ $t('saveDiffDialog.secure') }}</strong></template
          >
        </i18n-t>
      </label>
      <label>
        {{ $t('saveDiffDialog.expiresAfter') }}
        <select v-model.number="ttl" :disabled="!secure">
          <option v-for="opt in TTL_OPTIONS" :key="opt.hours" :value="opt.hours">
            {{ opt.label }}
          </option>
        </select>
      </label>
      <p class="dialog-note secure-note">
        <span :class="{ off: !secure }">{{
          $t('saveDiffDialog.deletesItselfAutomaticallyA')
        }}</span>
        <span :class="{ off: secure }">{{ $t('saveDiffDialog.keptUntilYouDelete') }}</span>
      </p>
      <div class="dialog-actions">
        <button type="submit" class="btn btn-primary">
          {{ submitLabel }}
        </button>
        <button type="button" class="btn btn-ghost" @click="cancel">
          {{ $t('common.cancel') }}
        </button>
      </div>
    </form>
  </DialogShell>
</template>

<style scoped src="./styles/SaveDiffDialog.css"></style>
