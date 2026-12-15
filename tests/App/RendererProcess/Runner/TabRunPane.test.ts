import { beforeEach, describe, expect, it } from 'vitest'
import TabRunPane from '../../../../src/App/RendererProcess/Runner/TabRunPane.vue'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { MOD } from '../../../../src/Shared/Ui/Keyboard/mod'
import { STATUS, runnerHarness } from '../../../Modules/Runner/Renderer/runnerHarness'
import { snippetTab } from '../../../Modules/Runner/Renderer/snippetRunHarness'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

beforeEach(() => {
  localStorage.clear()
})

async function runningPane(): Promise<ReturnType<typeof mountComponent>> {
  const harness = runnerHarness()
  harness.store.status = STATUS
  const { snippetRun } = snippetTab(harness.store)
  const mounted = mountComponent(
    TabRunPane,
    { tabKey: 'tab-1', snippetRun },
    { pinia: harness.pinia }
  )
  snippetRun.start()
  await mounted.settle()
  return mounted
}

describe('TabRunPane', () => {
  it('reads and steps the one output zoom every snippet shares', async () => {
    const mounted = await runningPane()
    const shell = useUiStore(mounted.pinia)
    mounted.find('.run-head button[aria-label="Zoom in"]').click()
    await mounted.settle()
    expect(shell.outputZoom).toBe(1.1)
    expect(shell.diffZoom).toBe(1)
    expect(mounted.find('.run-pane').style.getPropertyValue('--run-zoom')).toBe('1.1')
    const level = mounted.find(`.run-head button[aria-label="Reset zoom (${MOD}0)"]`)
    expect(level.textContent.trim()).toBe('110%')
    level.click()
    expect(shell.outputZoom).toBe(1)
  })
})
