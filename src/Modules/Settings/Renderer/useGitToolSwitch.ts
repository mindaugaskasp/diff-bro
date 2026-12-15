import { type Ref, onMounted, ref } from 'vue'
import type { GitTool, GitToolStatus } from './GitTool'
import { gitToolRefusal } from './gitToolRefusal'

export interface GitToolSwitch {
  readonly status: Ref<GitToolStatus | null>
  readonly isBusy: Ref<boolean>
  readonly error: Ref<string>
  readonly toggle: (isOn: boolean) => Promise<void>
}

// The switch IS the registration: turning it off removes the launcher and git's settings again.
export function useGitToolSwitch(tool: GitTool): GitToolSwitch {
  const status = ref<GitToolStatus | null>(null)
  const isBusy = ref(false)
  const error = ref('')
  const refresh = async (): Promise<void> => {
    status.value = await tool.status()
  }
  onMounted(() => void refresh())
  const toggle = async (isOn: boolean): Promise<void> => {
    isBusy.value = true
    error.value = ''
    const answer = await tool.turn(isOn)
    if (!answer.ok && answer.error !== 'cancelled') error.value = gitToolRefusal(answer.error)
    await refresh()
    isBusy.value = false
  }
  return { status, isBusy, error, toggle }
}
