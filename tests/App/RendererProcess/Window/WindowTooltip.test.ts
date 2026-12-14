import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useImageExportStore } from '../../../../src/App/RendererProcess/ImageExport/useImageExportStore'
import WindowTooltip from '../../../../src/App/RendererProcess/Window/WindowTooltip.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const DELAY_MS = 300

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

async function hoverTip(): Promise<ReturnType<typeof mountComponent>> {
  const mounted = mountComponent(WindowTooltip, {})
  const anchor = document.createElement('button')
  anchor.dataset['tip'] = 'Copy'
  mounted.root.append(anchor)
  anchor.dispatchEvent(new Event('mouseover', { bubbles: true }))
  await vi.advanceTimersByTimeAsync(DELAY_MS)
  return mounted
}

const bubbles = (mounted: ReturnType<typeof mountComponent>): string[] =>
  mounted.findAll('.tip-bubble').map((bubble) => bubble.textContent.trim())

describe('WindowTooltip', () => {
  it('shows the tip of what the pointer is over', async () => {
    expect(bubbles(await hoverTip())).toEqual(['Copy'])
  })

  it('hides the tip while the app’s picture is taken', async () => {
    const mounted = await hoverTip()
    useImageExportStore().isCapturing = true
    await mounted.settle()
    expect(bubbles(mounted)).toEqual([])
  })
})
