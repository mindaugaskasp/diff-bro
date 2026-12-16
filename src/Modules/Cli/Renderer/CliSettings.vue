<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { unwrap } from '../../../Shared/Kernel/unwrap'
import { t } from '../../../Shared/Ui/Locale/t'
import type { ShimClient } from '../Contract/ShimClient'
import { COMMANDS } from '../Domain/Help/commands'

const props = defineProps<{ client: ShimClient }>()

type Status = Extract<Awaited<ReturnType<ShimClient['shimStatus']>>, { ok: true }>['value']
type Changed = Awaited<ReturnType<ShimClient['installShim'] | ShimClient['removeShim']>>
type Refusal = Extract<Changed, { ok: false }>['error']

// Keys, resolved at each use: a sentence resolved once would freeze the locale.
const ERROR_KEYS: Readonly<Record<Refusal, string>> = {
  'foreign-file': 'cliSettings.differentExists',
  'write-failed': 'cliSettings.writeFailed'
}

const status = ref<Status | null>(null)
const isBusy = ref(false)
const error = ref('')

async function refresh(): Promise<void> {
  status.value = unwrap(await props.client.shimStatus({}))
}
onMounted(refresh)

async function run(change: () => Promise<Changed>): Promise<void> {
  isBusy.value = true
  error.value = ''
  const answer = await change()
  if (!answer.ok) error.value = t(ERROR_KEYS[answer.error])
  await refresh()
  isBusy.value = false
}

const install = (): Promise<void> => run(() => props.client.installShim({}))
const uninstall = (): Promise<void> => run(() => props.client.removeShim({}))
</script>

<template>
  <section>
    <h4>{{ $t('cliSettings.terminalCommand') }}</h4>
    <i18n-t keypath="cliSettings.intro" tag="p" class="dialog-note">
      <template #cmd><code>diffbro</code></template>
      <template #compare><code>diffbro compare a.json b.json</code></template>
      <template #create><code>diffbro create snippet</code></template>
      <template #save><code>diffbro clipboard save</code></template>
    </i18n-t>

    <div v-if="status" class="path">
      <code :title="status.target">{{ status.target }}</code>
      <span v-if="status.isInstalled" class="badge">{{ $t('cliSettings.installed') }}</span>
    </div>

    <i18n-t
      v-if="status?.isInstalled && !status.isOnPath"
      keypath="cliSettings.notOnPath"
      tag="p"
      class="setting-note"
    >
      <template #cmd><code>diffbro</code></template>
    </i18n-t>
    <p v-if="status?.isStale" class="setting-note">{{ $t('cliSettings.outOfDate') }}</p>
    <p v-if="error" class="setting-note">{{ error }}</p>

    <h4>{{ $t('cliSettings.commands') }}</h4>
    <dl class="cli-list">
      <template v-for="command in COMMANDS" :key="command.topic">
        <dt>
          <code>{{ command.usage }}</code>
        </dt>
        <dd>{{ $t(command.summaryKey) }}</dd>
      </template>
    </dl>
    <i18n-t keypath="cliSettings.helpHint" tag="p" class="setting-note">
      <template #cmd><code>diffbro help &lt;command&gt;</code></template>
    </i18n-t>

    <div class="dialog-actions">
      <button v-if="status?.isInstalled" class="btn" :disabled="isBusy" @click="uninstall">
        {{ $t('common.remove') }}
      </button>
      <button class="btn btn-primary" :disabled="isBusy" @click="install">
        {{ status?.isInstalled ? $t('cliSettings.reinstall') : $t('cliSettings.install') }}
      </button>
    </div>
  </section>
</template>

<style scoped src="./Styles/CliSettings.css"></style>
