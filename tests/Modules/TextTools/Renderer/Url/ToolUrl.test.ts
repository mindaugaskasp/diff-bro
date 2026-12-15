import { describe, expect, it } from 'vitest'
import { TOOL_OUTPUT_OFFER } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/toolOutputOffer'
import ToolUrl from '../../../../../src/Modules/TextTools/Renderer/Url/ToolUrl.vue'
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

const results = (panel: Panel): string[] =>
  panel.findAll('.tur-out-v').map((shown) => textOf(shown))

const cells = (panel: Panel): HTMLInputElement[] =>
  panel.findAll('input.tur-cell').filter((cell) => cell instanceof HTMLInputElement)

const cellSelector = (row: number, cell: number): string =>
  `.tur-params > div:nth-of-type(${String(row)}) input:nth-of-type(${String(cell)})`

async function paste(panel: Panel, text: string): Promise<void> {
  await typeInto(panel, 'textarea.tur-in', text)
}

describe('ToolUrl', () => {
  it('waits with a dash until there is text, and offers the result', async () => {
    const panel = mountPart(ToolUrl, { copyText, isCompact: true })
    expect(panel.find('.tur').classList.contains('compact')).toBe(true)
    expect(results(panel)).toEqual(['—'])
    expect(panel.find('button.tur-copy').classList.contains('waiting')).toBe(true)
    await paste(panel, 'a b')
    expect(results(panel)).toEqual(['a%20b'])
    expect(TOOL_OUTPUT_OFFER.value?.read()).toBe('a%20b')
    expect(TOOL_OUTPUT_OFFER.value?.language()).toBe('plaintext')
  })

  it('encodes a component or a full URI, and decodes either', async () => {
    const panel = mountPart(ToolUrl, { copyText })
    await paste(panel, 'https://x.io/a b')
    expect(results(panel)[0]).toBe('https%3A%2F%2Fx.io%2Fa%20b')
    await press(panel, 'Full URI')
    expect(results(panel)[0]).toBe('https://x.io/a%20b')
    await press(panel, 'Decode')
    await paste(panel, '%2F%20x')
    expect(results(panel)[0]).toBe('%2F x')
    await press(panel, 'Component')
    expect(results(panel)[0]).toBe('/ x')
  })

  it('copies the result and ticks its button', async () => {
    const panel = mountPart(ToolUrl, { copyText })
    await paste(panel, 'a&b')
    await press(panel, 'Copy result')
    expect(clipboard.copied).toEqual(['a%26b'])
    expect(isTicked(buttonNamed(panel, 'Copy result'))).toBe(true)
  })

  it('tables the query, and rebuilds the URL as it is edited', async () => {
    const panel = mountPart(ToolUrl, { copyText })
    expect(panel.root.querySelector('.tur-params')).toBeNull()
    await paste(panel, 'https://x.io/p?q=a+b&page=2')
    expect(cells(panel).map((cell) => cell.value)).toEqual(['q', 'a b', 'page', '2'])
    await typeInto(panel, cellSelector(2, 2), '3')
    expect(results(panel)[1]).toBe('https://x.io/p?q=a%20b&page=3')
    buttonNamed(panel, 'Remove parameter').click()
    await panel.settle()
    expect(results(panel)[1]).toBe('https://x.io/p?page=3')
    await press(panel, 'Parameter')
    await typeInto(panel, cellSelector(2, 1), 'new')
    expect(results(panel)[1]).toBe('https://x.io/p?page=3&new=')
  })

  it('copies the rebuilt URL', async () => {
    const panel = mountPart(ToolUrl, { copyText })
    await paste(panel, '/p?a=1')
    await press(panel, 'Copy URL')
    expect(clipboard.copied).toEqual(['/p?a=1'])
    expect(isTicked(buttonNamed(panel, 'Copy URL'))).toBe(true)
    expect(isTicked(buttonNamed(panel, 'Copy result'))).toBe(false)
  })
})
