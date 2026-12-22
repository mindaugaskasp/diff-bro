import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ToolEpoch from '../../../../../src/Modules/TextTools/Renderer/Epoch/ToolEpoch.vue'
import {
  type Panel,
  buttonNamed,
  clipboard,
  isTicked,
  mountPart,
  copyText,
  press,
  textOf,
  typeInto
} from '../ToolPanel/toolPanel'

const NOW = Date.UTC(2025, 6, 30, 13, 0, 0)

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
})

afterEach(() => {
  vi.useRealTimers()
})

const DATE_FIELD = 'input[aria-label^="Date and time"]'
const EPOCH_FIELD = 'input[aria-label="Unix timestamp"]'
const CALENDAR = 'input.te-cal-native'
const pickedEpoch = (panel: Panel): string => textOf(panel.find('.te-out-v'))

async function pickOption(panel: Panel, label: string): Promise<void> {
  buttonNamed(panel, label).click()
  await panel.settle()
}

describe('ToolEpoch', () => {
  it('shows the time now, ticking each second, in the unit picked', async () => {
    const panel = mountPart(ToolEpoch, { copyText })
    expect(textOf(panel.find('.te-now-v'))).toBe('1753880400')
    expect(panel.find('.te-now-v').dataset['tip']).toBe('Copy 1753880400')
    await vi.advanceTimersByTimeAsync(1000)
    expect(textOf(panel.find('.te-now-v'))).toBe('1753880401')
    await pickOption(panel, 'Milliseconds')
    expect(textOf(panel.find('.te-now-v'))).toBe('1753880401000')
  })

  it('names its options in sentence case, in full', () => {
    const panel = mountPart(ToolEpoch, { copyText })
    expect(panel.findAll('.te-controls .seg-opt').map((option) => textOf(option))).toEqual([
      'Seconds',
      'Milliseconds',
      'UTC',
      'Local'
    ])
  })

  it('copies the time now', async () => {
    const panel = mountPart(ToolEpoch, { copyText, isCompact: true })
    expect(panel.find('.te').classList.contains('compact')).toBe(true)
    panel.find('.te-now-v').click()
    await panel.settle()
    expect(clipboard.copied).toEqual(['1753880400'])
  })

  it('reads a typed wall clock as UTC or local, and copies its epoch', async () => {
    const panel = mountPart(ToolEpoch, { copyText })
    expect(pickedEpoch(panel)).toBe('—')
    await typeInto(panel, DATE_FIELD, '2025-07-30 13:00')
    expect(pickedEpoch(panel)).toBe('1753880400')
    await pickOption(panel, 'Local')
    expect(pickedEpoch(panel)).toBe(String(Date.parse('2025-07-30T13:00') / 1000))
    await press(panel, 'Copy epoch')
    expect(clipboard.copied).toEqual([pickedEpoch(panel)])
    expect(isTicked(buttonNamed(panel, 'Copy epoch'))).toBe(true)
  })

  it('offers no epoch to copy for text that is no date', async () => {
    const panel = mountPart(ToolEpoch, { copyText })
    await typeInto(panel, DATE_FIELD, 'soon')
    expect(pickedEpoch(panel)).toBe('—')
    expect(panel.root.querySelector('.te-out .te-copy')).toBeNull()
  })

  it('fills the field from the calendar, and ignores a cleared calendar', async () => {
    const panel = mountPart(ToolEpoch, { copyText })
    await typeInto(panel, CALENDAR, '2025-07-30T13:00')
    expect(panel.find('input.te-input', HTMLInputElement).value).toBe('2025-07-30 13:00')
    await typeInto(panel, CALENDAR, '')
    expect(panel.find('input.te-input', HTMLInputElement).value).toBe('2025-07-30 13:00')
  })

  it('fills the field with the time now', async () => {
    const panel = mountPart(ToolEpoch, { copyText })
    await press(panel, 'Now')
    expect(panel.find('input.te-input', HTMLInputElement).value).toBe('2025-07-30 13:00')
    expect(pickedEpoch(panel)).toBe('1753880400')
  })

  it('reads an epoch three ways, and copies any of them', async () => {
    const panel = mountPart(ToolEpoch, { copyText })
    await typeInto(panel, EPOCH_FIELD, '1753880400')
    expect(panel.findAll('.te-res-k').map((key) => textOf(key))).toEqual([
      'ISO 8601',
      'Relative',
      'Local'
    ])
    const readings = panel.findAll('.te-res-v').map((reading) => textOf(reading))
    expect(readings.slice(0, 2)).toEqual(['2025-07-30T13:00:00.000Z', 'just now'])
    const copies = panel.findAll('.te-res button')
    copies[0]?.click()
    await panel.settle()
    expect(clipboard.copied).toEqual(['2025-07-30T13:00:00.000Z'])
    expect(copies.map((button) => isTicked(button))).toEqual([true, false, false])
  })

  it('asks for a timestamp in the unit when the text is none', async () => {
    const panel = mountPart(ToolEpoch, { copyText })
    expect(panel.root.querySelector('.te-hint')).toBeNull()
    await typeInto(panel, EPOCH_FIELD, 'yesterday')
    expect(textOf(panel.find('.te-hint'))).toBe('Enter Unix seconds')
  })

  it('stops ticking once closed', () => {
    mountPart(ToolEpoch, { copyText }).unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
