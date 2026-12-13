import type { TourSample } from '../../../Modules/Onboarding/renderer'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useTabsStore } from '../Tabs/useTabsStore'

const isHoldingWork = (comparison: ReturnType<typeof useDiffStore>): boolean =>
  comparison.left !== null || comparison.right !== null || comparison.mode === 'paste'

// The sample pair, loaded into the blank start tab or a fresh one, which
// is marked so that it is never restored and never asks before closing.
export async function openTourSample(): Promise<TourSample | null> {
  const files = (await window.api.demoFiles()) ?? []
  if (files.length !== 2) return null
  const tabs = useTabsStore()
  const comparison = useDiffStore()
  const tabId = isHoldingWork(comparison) ? tabs.newTab() : tabs.activeId
  const tab = tabs.tabs.find((open) => open.id === tabId)
  if (!tab) return null
  tab.sample = true
  await comparison.dropFiles(files.map(({ name, content }) => ({ name, path: null, content })))
  comparison.dismissFormatHints(['left', 'right'])
  return { tabId: tab.id, files: files.map(({ name, content }) => ({ name, content })) }
}
