<script setup>
import { ref } from 'vue'
import { useEmailStore } from '../emailStore'
import DialogShell from '../../../../../Shared/Ui/DialogShell.vue'
import AppIcon from '../../../../../Shared/Ui/AppIcon.vue'

const email = useEmailStore()
const note = ref(email.noteTemplate)
</script>

<template>
  <DialogShell
    v-if="email.draft"
    width="440px"
    :title="$t('email.handoffDialog.emailThisDiff')"
    :should-close-on-escape="false"
    @close="email.cancel()"
  >
    <form class="dialog-form" @submit.prevent="email.send(note)">
      <div class="field">
        <span class="field-label">{{ $t('email.handoffDialog.toFromTheirTrustedKeys') }}</span>
        <ul class="to">
          <li v-for="r in email.draft.to" :key="r.fingerprint ?? r.email" class="chip">
            <AppIcon name="shield" />
            <span class="who">{{ r.label }}</span>
            <span class="addr">{{ r.email }}</span>
          </li>
        </ul>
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
        <button type="submit" class="btn btn-primary" :disabled="email.sending">
          {{
            email.sending
              ? $t('emailHandoffDialog.creating')
              : $t('emailHandoffDialog.createOpenMail')
          }}
        </button>
        <span class="spacer" />
        <button type="button" class="btn btn-ghost" @click="email.cancel()">
          {{ $t('common.cancel') }}
        </button>
      </div>
    </form>
  </DialogShell>
</template>

<style scoped src="./styles/EmailHandoffDialog.css"></style>
