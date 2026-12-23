<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import type { EmailStore } from './EmailStore'

const props = defineProps<{ store: EmailStore }>()
const note = ref(props.store.noteTemplate)
</script>

<template>
  <DialogShell
    v-if="store.draft"
    size="medium"
    :title="$t('email.handoffDialog.emailThisDiff')"
    :should-close-on-escape="false"
    @close="store.cancel()"
  >
    <form class="dialog-form" @submit.prevent="store.send(note)">
      <div class="field">
        <span class="field-label">{{ $t('email.handoffDialog.to') }}</span>
        <ul class="to">
          <li v-for="(r, index) in store.draft.to" :key="index" class="chip">
            <AppIcon name="shield" />
            <span class="who">{{ r.label }}</span>
            <span class="addr">{{ r.email }}</span>
          </li>
        </ul>
        <span class="field-hint">{{ $t('email.handoffDialog.toHint') }}</span>
      </div>

      <label class="field">
        <span class="field-label">{{ $t('email.handoffDialog.note') }}</span>
        <textarea
          v-model="note"
          rows="3"
          :placeholder="$t('email.handoffDialog.optionalGoesInTheMessage')"
        />
      </label>

      <p class="strip">
        <AppIcon name="clipboard" />
        <i18n-t keypath="email.handoffDialog.pasteNote" tag="span">
          <template #paste
            ><strong>{{ $t('email.handoffDialog.pasteIt') }}</strong></template
          >
        </i18n-t>
      </p>

      <div class="dialog-actions">
        <button type="button" class="btn btn-ghost" @click="store.cancel()">
          {{ $t('common.cancel') }}
        </button>
        <button type="submit" class="btn btn-primary" :disabled="store.isSending">
          {{
            store.isSending
              ? $t('emailHandoffDialog.creating')
              : $t('emailHandoffDialog.createOpenMail')
          }}
        </button>
      </div>
    </form>
  </DialogShell>
</template>

<style scoped src="./Styles/EmailHandoffDialog.css"></style>
