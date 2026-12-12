import type { Ref } from 'vue'
import {
  type StreamedDiff,
  type StreamedDiffPorts,
  useStreamedDiff as streamedOver
} from '../../Modules/Comparison/renderer'
import { useUiStore } from '../../renderer/src/stores/uiStore.js'
import { useDiffStore } from './useDiffStore'

// A zoom level of the legacy interface store.
const zoomOf = (held: unknown): number => (typeof held === 'number' ? held : 1)

export function useStreamedDiff(element: Ref<Element | null>): StreamedDiff {
  const interfaceStore = useUiStore()
  const ports: StreamedDiffPorts = {
    comparison: () => useDiffStore(),
    zoom: () => zoomOf(interfaceStore.diffZoom),
    streams: window.api
  }
  return streamedOver(element, ports)
}
