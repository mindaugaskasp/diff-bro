import { type Ref, ref } from 'vue'
import type { ConvertTool } from './ConvertTool'

// The tool open in the launcher's panel, and the last that was: that one
// is never cleared, so the panel and its input stay mounted once left.
export function launcherTools(): {
  convertTool: Ref<ConvertTool | null>
  lastTool: Ref<ConvertTool | null>
  exitConvert: () => void
} {
  const convertTool = ref<ConvertTool | null>(null)
  return {
    convertTool,
    lastTool: ref<ConvertTool | null>(null),
    exitConvert: (): void => {
      convertTool.value = null
    }
  }
}
