import { describe, expect, it } from 'vitest'
import { SharedStringsParser } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/SharedStringsParser'
import { chunk, close, open, send, sendText } from './xmlEvents'

describe('SharedStringsParser', () => {
  it('joins the runs of one entry and decodes their entities', () => {
    const parser = new SharedStringsParser()
    open(parser, 'si')
    sendText(parser, 't', 'Net ')
    sendText(parser, 't', 'a &amp; b')
    close(parser, 'si')
    expect(parser.strings()).toEqual(['Net a & b'])
  })

  it('leaves a phonetic run out, and reads on after it', () => {
    const parser = new SharedStringsParser()
    open(parser, 'si')
    sendText(parser, 't', 'kept')
    open(parser, 'rPh')
    sendText(parser, 't', 'reading')
    close(parser, 'rPh')
    close(parser, 'si')
    open(parser, 'si')
    sendText(parser, 't', 'after')
    close(parser, 'si')
    expect(parser.strings()).toEqual(['kept', 'after'])
  })

  it('keeps an empty entry in place and ignores text outside a t', () => {
    const parser = new SharedStringsParser()
    send(parser, 'si')
    open(parser, 'si')
    parser.text(chunk('stray'))
    close(parser, 'si')
    expect(parser.strings()).toEqual(['', ''])
  })
})
