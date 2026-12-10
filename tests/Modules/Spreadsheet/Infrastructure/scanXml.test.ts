import { describe, expect, it } from 'vitest'
import type { XmlSink } from '../../../../src/Modules/Spreadsheet/Domain/XmlSink'
import { XlsxError } from '../../../../src/Modules/Spreadsheet/Domain/XlsxError'
import { scanXml } from '../../../../src/Modules/Spreadsheet/Infrastructure/scanXml'

function recorder(stopAfter = Number.POSITIVE_INFINITY): { sink: XmlSink; events: string[] } {
  const events: string[] = []
  const sink: XmlSink = {
    open: (element) => {
      const name = String(element.attribute('name'))
      events.push(`<${element.name} ${name}|${String(element.decodedAttribute('name'))}>`)
    },
    text: (chunk) => events.push(`${chunk.raw}|${chunk.decode()}`),
    close: (name) => events.push(`</${name}>`),
    hasEnough: () => events.length >= stopAfter
  }
  return { sink, events }
}

const scanMalformed = (): void => {
  scanXml('<open><unclosed attr="x></open>', {}, 'sheet XML')
}

describe('scanXml', () => {
  it('sends each element, its text and its attributes, raw and decoded', () => {
    const { sink, events } = recorder()
    scanXml('<a name="P&amp;L"><b>x &lt; y</b></a>', sink, 'XML')
    expect(events).toEqual([
      '<a P&amp;L|P&L>',
      '<b undefined|undefined>',
      'x &lt; y|x < y',
      '</b>',
      '</a>'
    ])
  })

  it('walks a sink that listens to nothing', () => {
    expect(() => {
      scanXml('<a><b>x</b></a>', {}, 'XML')
    }).not.toThrow()
  })

  it('stops as soon as the sink has enough', () => {
    const { sink, events } = recorder(3)
    scanXml('<a><b/><c/><d/></a>', sink, 'XML')
    expect(events).toEqual(['<a undefined|undefined>', '<b undefined|undefined>', '</b>'])
  })

  it('reports malformed XML as an XlsxError that names the document', () => {
    expect(scanMalformed).toThrow(XlsxError)
    expect(scanMalformed).toThrow(/^malformed sheet XML: .+/)
  })
})
