import { describe, expect, it } from 'vitest'
import type { Block } from '../../../../../src/Modules/TextTools/Domain/Markup/Block'
import { BlockParser } from '../../../../../src/Modules/TextTools/Domain/Markup/BlockParser'

const code = (body: string): Block => ({ type: 'code', code: body })

// One block for each run of lines that start with a digit; "skip" lines belong to none.
class DigitRunParser extends BlockParser {
  protected takeBlock(): Block | null {
    if (this.line === 'skip') {
      this.skipLine()
      return null
    }
    const run = this.takeMatches(/^\d/, ([digit]) => digit !== '9')
    if (run.length > 0) return code(run.map((match) => match.input).join('+'))
    return code(`${this.takeLine()}|${this.peek(0)}`)
  }
}

const parse = (source: string): Block[] => new DigitRunParser(source).parse()

describe('BlockParser', () => {
  it('reads every line ending as one', () => {
    expect(parse('a\r\nb\rc\nd')).toEqual([code('a|b'), code('b|c'), code('c|d'), code('d|')])
  })

  it('asks its dialect for blocks until the lines run out', () => {
    expect(parse('1\n2\nx')).toEqual([code('1+2'), code('x|')])
  })

  it('leaves out a line its dialect passes over', () => {
    expect(parse('skip\n1\nskip')).toEqual([code('1')])
  })

  it('stops taking matches at one that is not wanted', () => {
    expect(parse('1\n9')).toEqual([code('1'), code('9|')])
  })

  it('reads past the last line as empty', () => {
    expect(parse('')).toEqual([code('|')])
  })
})
