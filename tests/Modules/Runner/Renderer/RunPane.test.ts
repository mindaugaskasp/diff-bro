import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RunnerClient } from '../../../../src/Modules/Runner/Contract/RunnerClient'
import { isInRunPane } from '../../../../src/Modules/Runner/Renderer/isInRunPane'
import RunPane from '../../../../src/Modules/Runner/Renderer/RunPane.vue'
import { MOD } from '../../../../src/Shared/Ui/Keyboard/mod'
import AppIcon from '../../../../src/Shared/Ui/Icons/AppIcon.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { type Harness, STATUS, runnerHarness } from './runnerHarness'
import { type Tab, snippetTab } from './snippetRunHarness'

type StartReply = Awaited<ReturnType<RunnerClient['startRun']>>
type Shown = Harness & Tab & Mounted<PropsOf<typeof RunPane>>

const OUT = { key: 'tab-1', runId: 'run-1' }

function mountPane(changes: Parameters<typeof runnerHarness>[0] = {}): Shown {
  const harness = runnerHarness(changes)
  harness.store.status = STATUS
  const tab = snippetTab(harness.store)
  const mounted = mountComponent(
    RunPane,
    { tabKey: 'tab-1', snippetRun: tab.snippetRun, zoom: 1, zoomLabel: '100%' },
    { pinia: harness.pinia }
  )
  return { ...harness, ...tab, ...mounted }
}

async function finishedPane(): Promise<Shown> {
  const shown = mountPane()
  shown.snippetRun.start()
  await shown.settle()
  shown.output({ ...OUT, stream: 'out', text: 'one\n' })
  shown.output({ ...OUT, stream: 'err', text: 'two\n' })
  shown.exit({ ...OUT, reason: 'exit', code: 0, ms: 12 })
  await shown.settle()
  return shown
}

function iconMarkup(name: string): string {
  return mountComponent(AppIcon, { name }).root.querySelector('svg')?.innerHTML ?? ''
}

const shownIcon = (shown: Shown, selector: string): string =>
  shown.find(`${selector} svg`, SVGElement).innerHTML

const buttonNamed = (shown: Shown, name: string): HTMLElement =>
  shown.find(`.run-head button[aria-label="${name}"]`)

const RESET_ZOOM = `Reset zoom (${MOD}0)`

describe('RunPane', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('is not there before the tab runs anything', () => {
    expect(mountPane().root.querySelector('.run-pane')).toBeNull()
  })

  it('counts the seconds while the run goes on, with only Close to press', async () => {
    vi.useFakeTimers()
    const shown = mountPane()
    shown.snippetRun.start()
    await shown.settle()
    expect(shown.find('.run-state').textContent.trim()).toBe('Running')
    expect(shown.root.querySelector('.run-spin')).not.toBeNull()
    vi.advanceTimersByTime(2000)
    await shown.settle()
    expect(shown.find('.run-details').textContent).toBe('Python 3.12.1 · 2 s')
    expect(
      shown.findAll('.run-head button').map((button) => button.getAttribute('aria-label'))
    ).toEqual(['Zoom out', RESET_ZOOM, 'Zoom in', 'Close'])
  })

  it('shows the output, errors marked, and how the run ended', async () => {
    const shown = await finishedPane()
    expect(shown.find('.run-out').textContent).toBe('one\ntwo\n')
    expect(shown.find('.run-err').textContent).toBe('two\n')
    expect(shown.find('.run-state').classList).toContain('finished')
    expect(shownIcon(shown, '.run-state')).toBe(iconMarkup('check'))
    expect(shown.find('.run-details').textContent).toBe('Python 3.12.1 · exit 0 · 12 ms')
  })

  it('marks a run that failed, and says why main would not start it', async () => {
    const refused: StartReply = { ok: false, error: { code: 'bad-command', message: 'Not curl' } }
    const shown = mountPane({ startRun: () => Promise.resolve(refused) })
    shown.snippetRun.start()
    await shown.settle()
    expect(shownIcon(shown, '.run-state')).toBe(iconMarkup('alert'))
    expect(shown.find('.run-details').textContent).toBe('Python')
    expect(shown.find('.run-out').textContent).toBe('Not curl')
  })

  it('runs again the way it ran: whole, or up to the same line', async () => {
    const shown = await finishedPane()
    buttonNamed(shown, 'Run again').click()
    await shown.settle()
    shown.snippetRun.startLine(1)
    await shown.settle()
    shown.exit({ ...OUT, reason: 'exit', code: 0 })
    await shown.settle()
    buttonNamed(shown, 'Run again').click()
    await shown.settle()
    const started = shown.asked.filter(([name]) => name === 'startRun')
    expect(started.map((asked) => asked[2])).toEqual([
      'print(1)\nprint(2)',
      'print(1)\nprint(2)',
      'print(1)',
      'print(1)'
    ])
  })

  it('runs nothing again once the snippet is no longer in a language that runs', async () => {
    const shown = await finishedPane()
    shown.draft.language.value = 'markdown'
    buttonNamed(shown, 'Run again').click()
    await shown.settle()
    expect(shown.asked.filter(([name]) => name === 'startRun')).toHaveLength(1)
  })

  it('copies the output, and ticks the button only when the clipboard took it', async () => {
    const shown = await finishedPane()
    shown.clipboard.isWorking = false
    buttonNamed(shown, 'Copy output').click()
    await shown.settle()
    expect(shownIcon(shown, '.run-head button[aria-label="Copy output"]')).toBe(iconMarkup('copy'))
    shown.clipboard.isWorking = true
    buttonNamed(shown, 'Copy output').click()
    await shown.settle()
    expect(shownIcon(shown, '.run-head button[aria-label="Copy output"]')).toBe(iconMarkup('check'))
    expect(shown.copied).toEqual(['one\ntwo\n', 'one\ntwo\n'])
  })

  it('keeps the output as a snippet, clears it, and closes', async () => {
    const shown = await finishedPane()
    shown
      .findAll('.run-head button')
      .find((button) => button.textContent.trim() === 'Save as snippet')
      ?.click()
    expect(shown.kept).toEqual(['one\ntwo\n'])
    buttonNamed(shown, 'Clear').click()
    await shown.settle()
    expect(shown.find('.run-out').textContent).toBe('')
    buttonNamed(shown, 'Close').click()
    await shown.settle()
    expect(shown.root.querySelector('.run-pane')).toBeNull()
  })

  it('follows the output only while the pane is scrolled to its end', async () => {
    const shown = await finishedPane()
    const pane = shown.find('.run-out')
    Object.defineProperty(pane, 'scrollHeight', { configurable: true, value: 500 })
    Object.defineProperty(pane, 'clientHeight', { configurable: true, value: 100 })
    Object.defineProperty(pane, 'scrollTop', { configurable: true, writable: true, value: 0 })
    shown.output({ ...OUT, stream: 'out', text: 'three\n' })
    await shown.settle()
    expect(pane.scrollTop).toBe(0)
    pane.scrollTop = 390
    shown.output({ ...OUT, stream: 'out', text: 'four\n' })
    await shown.settle()
    expect(pane.scrollTop).toBe(500)
  })

  it('reads its output at its own zoom, and shows the level between its steps', async () => {
    const shown = await finishedPane()
    await shown.setProps({ zoom: 1.25, zoomLabel: '125%' })
    expect(shown.find('.run-pane').style.getPropertyValue('--run-zoom')).toBe('1.25')
    expect(buttonNamed(shown, RESET_ZOOM).textContent.trim()).toBe('125%')
  })

  it('steps its zoom out, back to 100% and in', async () => {
    const shown = await finishedPane()
    for (const name of ['Zoom out', RESET_ZOOM, 'Zoom in']) buttonNamed(shown, name).click()
    expect(shown.emissions('zoom')).toEqual([[-1], [0], [1]])
  })

  it('takes keyboard focus in its output, which counts as inside the pane', async () => {
    const shown = await finishedPane()
    const out = shown.find('.run-out')
    expect(out.tabIndex).toBe(0)
    expect(isInRunPane(out)).toBe(true)
    expect(isInRunPane(buttonNamed(shown, 'Close'))).toBe(true)
    expect(isInRunPane(shown.root.ownerDocument.body)).toBe(false)
    expect(isInRunPane(null)).toBe(false)
  })
})
