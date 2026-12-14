import { describe, expect, it } from 'vitest'
import { TOOL_OUTPUT_OFFER } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/toolOutputOffer'
import ToolXml from '../../../../../src/Modules/TextTools/Renderer/Xml/ToolXml.vue'
import {
  type Panel,
  buttonNamed,
  clipboard,
  copyText,
  isTicked,
  mountPart,
  press,
  textOf,
  typeInto
} from '../ToolPanel/toolPanel'

const XML = '<shop><item id="1">tea</item><item id="2">milk</item></shop>'

const shapedXml = (panel: Panel): string => panel.find('pre.txm-text').textContent
const treeTags = (panel: Panel): string[] =>
  panel.findAll('.txm-tree .xt-tag').map((tag) => tag.textContent)

async function paste(panel: Panel, text: string): Promise<void> {
  await typeInto(panel, 'textarea.txm-in', text)
}

async function filterBy(panel: Panel, path: string): Promise<void> {
  await typeInto(panel, 'input.txm-filter', path)
}

describe('ToolXml', () => {
  it('shows nothing until XML is pasted, and offers nothing', async () => {
    const panel = mountPart(ToolXml, { copyText, isCompact: true })
    expect(panel.find('.txm').classList.contains('compact')).toBe(true)
    await paste(panel, '   ')
    expect(panel.root.querySelector('.txm-err, .txm-ctrls')).toBeNull()
    expect(TOOL_OUTPUT_OFFER.value?.read()).toBe('')
    expect(TOOL_OUTPUT_OFFER.value?.language()).toBe('xml')
  })

  it('says where XML is broken, and that text with no elements is none', async () => {
    const panel = mountPart(ToolXml, { copyText })
    await paste(panel, '<a>\n  <b>')
    expect(textOf(panel.find('.txm-err'))).toBe('Unclosed tag <b> (line 2, column 3)')
    await paste(panel, 'just words')
    expect(textOf(panel.find('.txm-err'))).toBe('No XML elements found')
  })

  it('pretty-prints and minifies, with the tree beside it', async () => {
    const panel = mountPart(ToolXml, { copyText })
    await paste(panel, XML)
    expect(shapedXml(panel)).toContain('\n  <item id="1">tea</item>')
    expect(treeTags(panel)).toEqual(['shop', 'item', 'item'])
    await press(panel, 'Minify')
    expect(shapedXml(panel)).toBe(XML)
    expect(TOOL_OUTPUT_OFFER.value?.read()).toBe(XML)
  })

  it('narrows the tree to what an XPath finds, counting the matches', async () => {
    const panel = mountPart(ToolXml, { copyText })
    await paste(panel, XML)
    await filterBy(panel, '//item[2]')
    expect(textOf(panel.find('.txm-count'))).toBe('· 1 match')
    expect(treeTags(panel)).toEqual(['item'])
    expect(panel.root.querySelector('.txm-values')).toBeNull()
  })

  it('lists attribute values an XPath finds instead of a tree', async () => {
    const panel = mountPart(ToolXml, { copyText })
    await paste(panel, XML)
    await filterBy(panel, '//item/@id')
    expect(panel.findAll('.txm-values li').map((found) => found.textContent)).toEqual(['1', '2'])
    expect(panel.root.querySelector('.txm-tree')).toBeNull()
  })

  it('says a path it cannot follow', async () => {
    const panel = mountPart(ToolXml, { copyText })
    await paste(panel, XML)
    await filterBy(panel, '!!')
    expect(panel.find('.txm-err').textContent).not.toBe('')
    expect(panel.root.querySelector('.txm-block')).toBeNull()
  })

  it('copies the shaped XML', async () => {
    const panel = mountPart(ToolXml, { copyText })
    await paste(panel, '<a/>')
    await press(panel, 'Minify')
    await press(panel, 'Copy')
    expect(clipboard.copied).toEqual(['<a/>'])
    expect(isTicked(buttonNamed(panel, 'Copy'))).toBe(true)
  })
})
