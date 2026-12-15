import { describe, expect, it } from 'vitest'
import { diagramFault } from '../../../../../src/Modules/Comparison/Domain/Diagram/diagramFault'

describe('why a diagram could not be read', () => {
  it('is the message of what was thrown, or the thing itself', () => {
    expect(diagramFault(new Error('No diagram type detected'))).toBe('No diagram type detected')
    expect(diagramFault({ message: 'from a plain fault' })).toBe('from a plain fault')
    expect(diagramFault('thrown as text')).toBe('thrown as text')
    expect(diagramFault(7)).toBe('7')
  })

  it('drops a leading Error: in any case, and the space around the rest', () => {
    expect(diagramFault(new Error('Error: Parse error on line 2'))).toBe('Parse error on line 2')
    expect(diagramFault('ERROR:\n  bad arrow  ')).toBe('bad arrow')
    expect(diagramFault('an error: in the middle')).toBe('an error: in the middle')
  })

  it('is four hundred characters at most', () => {
    expect(diagramFault('x'.repeat(401))).toBe('x'.repeat(400))
    expect(diagramFault(`  ${'x'.repeat(400)}`)).toBe('x'.repeat(400))
  })

  it('says a diagram could not be read where the fault says nothing', () => {
    expect(diagramFault('')).toBe('Could not read this diagram.')
    expect(diagramFault(new Error('Error:   '))).toBe('Could not read this diagram.')
  })
})

describe('a fault with no message of its own', () => {
  it('is told as the thing thrown', () => {
    expect(diagramFault({ code: 4 })).toBe('[object Object]')
    expect(diagramFault({ message: null, toString: () => 'named itself' })).toBe('named itself')
  })
})
