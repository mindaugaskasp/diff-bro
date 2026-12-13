<script setup lang="ts">
import type { LogFolder } from '../LogFolder'
import { useBusy } from '../useBusy'
import { useFolderPlace } from '../useFolderPlace'
import { useLogClear } from '../useLogClear'

const props = defineProps<{ folder: LogFolder }>()
const { dir, isDefault, refresh } = useFolderPlace(props.folder.place)
const { isBusy, whileBusy } = useBusy()
const { isArmed, label: clearLabel, request: requestClear } = useLogClear(props.folder.clear)

const choose = (): Promise<void> =>
  whileBusy(async () => {
    if ((await props.folder.choose()) === 'moved') await refresh()
  })
const reset = (): Promise<void> =>
  whileBusy(async () => {
    await props.folder.reset()
    await refresh()
  })
</script>

<template>
  <section>
    <h4>{{ $t('logSettings.logs') }}</h4>
    <i18n-t keypath="logSettings.intro" tag="p" class="dialog-note">
      <template #never
        ><strong>{{ $t('logSettings.neverSent') }}</strong></template
      >
    </i18n-t>
    <div class="path">
      <code :title="dir">{{ dir }}</code>
      <span v-if="isDefault" class="badge">{{ $t('logSettings.default') }}</span>
    </div>
    <div class="dialog-actions">
      <button class="btn" :disabled="isBusy" @click="folder.reveal()">
        {{ $t('logSettings.reveal') }}
      </button>
      <button
        class="btn"
        :class="{ armed: isArmed }"
        :data-tip="
          isArmed ? $t('logSettings.clickAgainToPermanently') : $t('logSettings.deleteAllLocalLog')
        "
        @click="requestClear"
      >
        {{ clearLabel }}
      </button>
      <button class="btn" :disabled="isBusy || isDefault" @click="reset">
        {{ $t('logSettings.useDefault') }}
      </button>
      <button class="btn btn-primary" :disabled="isBusy" @click="choose">
        {{ $t('logSettings.changeFolder') }}
      </button>
    </div>
  </section>
</template>

<style scoped src="../Styles/SettingsDialog.css"></style>
