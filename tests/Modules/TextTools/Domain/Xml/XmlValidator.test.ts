import { describe, expect, it } from 'vitest'
import { XmlValidator } from '../../../../../src/Modules/TextTools/Domain/Xml/XmlValidator'

describe('XmlValidator', () => {
  it('accepts balanced tags', () => {
    expect(new XmlValidator('<a><b/></a>').validate()).toEqual({ isValid: true })
  })

  it('names a mismatch and where it is', () => {
    expect(new XmlValidator('<a>\n</b>').validate()).toEqual({
      isValid: false,
      error: 'Mismatched closing tag </b> (expected </a>)',
      line: 2,
      column: 1
    })
  })

  it('names the innermost tag left open', () => {
    expect(new XmlValidator('<a>\n <b>').validate()).toEqual({
      isValid: false,
      error: 'Unclosed tag <b>',
      line: 2,
      column: 2
    })
  })

  it('finds no elements in a comment', () => {
    expect(new XmlValidator('<!-- <a> -->').validate()).toEqual({
      isValid: false,
      error: 'No XML elements found'
    })
  })

  it('answers the same when asked twice', () => {
    const validator = new XmlValidator('<a><b></a>')
    expect(validator.validate().isValid).toBe(false)
    expect(validator.validate().isValid).toBe(false)
  })
})
