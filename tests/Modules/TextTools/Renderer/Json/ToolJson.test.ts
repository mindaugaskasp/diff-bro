import { describe, expect, it, vi } from 'vitest'
import ToolJson from '../../../../../src/Modules/TextTools/Renderer/Json/ToolJson.vue'
import { TOOL_OUTPUT_OFFER } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/toolOutputOffer'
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

const shapedJson = (panel: Panel): string =>
  panel
    .findAll('pre.tjs-text > div')
    .map((line) => line.textContent)
    .join('\n')

const FIXED_ROWS = ['tjs-in-field', 'tjs-ctrls', 'tjs-block']

const rowsOf = (panel: Panel): string[] =>
  [...panel.find('.tjs').children].map(
    (row) => FIXED_ROWS.find((name) => row.classList.contains(name)) ?? row.className
  )

const treeKeys = (panel: Panel): (string | null)[] =>
  panel.findAll('.tjs-block > .tjs-tree .jt-key').map((key) => key.textContent)

async function paste(panel: Panel, text: string): Promise<void> {
  await typeInto(panel, 'textarea.hl-text', text)
}

async function filterBy(panel: Panel, path: string): Promise<void> {
  await typeInto(panel, 'input.tjs-filter', path)
}

describe('ToolJson', () => {
  it('has its controls and an empty result before any JSON is pasted', () => {
    const panel = mountPart(ToolJson, { copyText, isCompact: true })
    expect(panel.find('.tjs').classList.contains('compact')).toBe(true)
    expect(rowsOf(panel)).toEqual(FIXED_ROWS)
    expect(textOf(panel.find('.tjs-title'))).toBe('Result')
    expect(panel.findAll('.tjs-bh button').map((button) => textOf(button))).toEqual([
      'Text',
      'Tree',
      ''
    ])
    expect(shapedJson(panel)).toBe('')
    expect(textOf(panel.find('.tjs-count'))).toBe('')
    expect(buttonNamed(panel, 'Text').getAttribute('aria-pressed')).toBe('true')
    expect(buttonNamed(panel, 'Copy').disabled).toBe(true)
    expect(panel.root.querySelector('.tjs-err')).toBeNull()
    expect(TOOL_OUTPUT_OFFER.value?.read()).toBe('')
    expect(TOOL_OUTPUT_OFFER.value?.language()).toBe('json')
  })

  it('says why text is not JSON where the result goes, with every row in place', async () => {
    const panel = mountPart(ToolJson, { copyText })
    await paste(panel, '{nope')
    expect(textOf(panel.find('.tjs-block > .tjs-err'))).toMatch(/JSON/)
    expect(rowsOf(panel)).toEqual(FIXED_ROWS)
    expect(panel.root.querySelector('.tjs-text')).toBeNull()
    expect(buttonNamed(panel, 'Copy').disabled).toBe(true)
  })

  it('pretty-prints, minifies and sorts, coloured', async () => {
    const panel = mountPart(ToolJson, { copyText })
    await paste(panel, '{"b": 1, "a": [true]}')
    expect(rowsOf(panel)).toEqual(FIXED_ROWS)
    expect(shapedJson(panel)).toBe('{\n  "b": 1,\n  "a": [\n    true\n  ]\n}')
    expect(panel.find('pre.tjs-text .syn-number').textContent).toBe('1')
    expect(panel.root.querySelector('.tjs-tree')).toBeNull()
    await press(panel, 'Minify')
    expect(shapedJson(panel)).toBe('{"b":1,"a":[true]}')
    await press(panel, 'Sort keys')
    expect(shapedJson(panel)).toBe('{\n  "a": [\n    true\n  ],\n  "b": 1\n}')
    expect(TOOL_OUTPUT_OFFER.value?.read()).toBe(shapedJson(panel))
  })

  it('shows the same result as a tree in the same box, and back', async () => {
    const panel = mountPart(ToolJson, { copyText })
    await paste(panel, '{"b": 1, "a": [true]}')
    await press(panel, 'Tree')
    expect(treeKeys(panel)).toEqual(['b', 'a', '0'])
    expect(panel.root.querySelector('.tjs-text')).toBeNull()
    expect(rowsOf(panel)).toEqual(FIXED_ROWS)
    await press(panel, 'Sort keys')
    expect(treeKeys(panel)).toEqual(['a', '0', 'b'])
    await press(panel, 'Text')
    expect(panel.root.querySelector('.tjs-tree')).toBeNull()
    expect(shapedJson(panel)).toBe('{\n  "a": [\n    true\n  ],\n  "b": 1\n}')
  })

  it('keeps an empty result while Tree is picked and nothing is pasted', async () => {
    const panel = mountPart(ToolJson, { copyText })
    await press(panel, 'Tree')
    expect(panel.root.querySelector('.tjs-tree')).toBeNull()
    expect(shapedJson(panel)).toBe('')
    expect(rowsOf(panel)).toEqual(FIXED_ROWS)
  })

  it('narrows to what a JSONPath finds, counting the matches', async () => {
    const panel = mountPart(ToolJson, { copyText })
    await paste(panel, '{"users": [{"id": 1}, {"id": 2}]}')
    await filterBy(panel, '$.users[*].id')
    expect(textOf(panel.find('.tjs-count'))).toBe('2 matches')
    expect(shapedJson(panel)).toBe('[\n  1,\n  2\n]')
    await filterBy(panel, '$.users[0].id')
    expect(textOf(panel.find('.tjs-count'))).toBe('1 match')
    expect(shapedJson(panel)).toBe('1')
  })

  it('says a path it cannot follow, and offers nothing then', async () => {
    const panel = mountPart(ToolJson, { copyText })
    await paste(panel, '{"a": 1}')
    await filterBy(panel, '$$$')
    expect(textOf(panel.find('.tjs-block > .tjs-err'))).toBe('Unsupported path.')
    expect(rowsOf(panel)).toEqual(FIXED_ROWS)
    expect(panel.root.querySelector('.tjs-text')).toBeNull()
    expect(TOOL_OUTPUT_OFFER.value?.read()).toBe('')
  })

  it('copies the shaped JSON whichever view shows, and ticks the button', async () => {
    const panel = mountPart(ToolJson, { copyText })
    await paste(panel, '[1]')
    await press(panel, 'Minify')
    await press(panel, 'Copy')
    await press(panel, 'Tree')
    await press(panel, 'Copy')
    expect(clipboard.copied).toEqual(['[1]', '[1]'])
    expect(isTicked(buttonNamed(panel, 'Copy'))).toBe(true)
  })

  it('works a large input out once typing pauses, and shows a long result uncoloured', async () => {
    vi.useFakeTimers()
    try {
      const panel = mountPart(ToolJson, { copyText })
      const large = JSON.stringify({
        items: Array.from({ length: 2500 }, (_unused, id) => ({ id }))
      })
      await paste(panel, large)
      expect(panel.find('pre.tjs-text').textContent).toBe('')
      await vi.advanceTimersByTimeAsync(120)
      const shaped = panel.find('pre.tjs-text')
      expect([shaped.children.length, shaped.textContent.split('\n').length]).toEqual([0, 7504])
      expect(shaped.textContent.startsWith('{\n  "items": [')).toBe(true)
      panel.unmount()
    } finally {
      vi.useRealTimers()
    }
  })
})
