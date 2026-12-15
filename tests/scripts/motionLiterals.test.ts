import { describe, expect, it } from 'vitest'
import { motionLiterals } from '../../scripts/lib/motionLiterals.mjs'

const literalsOf = (css: string): string[] =>
  motionLiterals(css).map((found: { literal: string }) => found.literal)

describe('motionLiterals', () => {
  it('passes motion that reads its tokens', () => {
    const css = [
      '.a {',
      '  transition: opacity var(--motion-fast) var(--ease-standard);',
      '  animation: spin var(--motion-spin) linear infinite;',
      '  animation: tick var(--motion-tick) steps(1, end) infinite;',
      '}'
    ].join('\n')
    expect(motionLiterals(css)).toEqual([])
  })

  it('flags a literal duration in a shorthand or a longhand', () => {
    const css = [
      '.a {',
      '  transition: opacity 0.12s;',
      '  animation-duration: 120ms;',
      '  transition-delay: .5s;',
      '}'
    ].join('\n')
    expect(motionLiterals(css)).toEqual([
      { line: 2, text: 'transition: opacity 0.12s;', literal: '0.12s' },
      { line: 3, text: 'animation-duration: 120ms;', literal: '120ms' },
      { line: 4, text: 'transition-delay: .5s;', literal: '.5s' }
    ])
  })

  it('flags a literal curve, but not a token named after one', () => {
    const css = [
      '  transition: opacity var(--motion-fast) ease-out;',
      '  animation: wash var(--motion-wash) cubic-bezier(0.2, 0, 0, 1);',
      '  transition-timing-function: var(--ease-exit);'
    ].join('\n')
    expect(literalsOf(css)).toEqual(['ease-out', 'cubic-bezier('])
  })

  it('reads a wrapped declaration to its end, and no further', () => {
    const css = [
      '  transition:',
      '    color var(--motion-fast),',
      '    box-shadow 0.12s;',
      '  width: 120ms;'
    ].join('\n')
    expect(motionLiterals(css)).toEqual([{ line: 3, text: 'box-shadow 0.12s;', literal: '0.12s' }])
  })

  it('lets a zero through: it is the absence of motion', () => {
    expect(motionLiterals('  transition: opacity 0s;\n  animation-delay: 0ms;')).toEqual([])
  })

  it('ignores what is not motion, and a time inside a comment', () => {
    const css = '  margin: 2s;\n  transition: none; /* was 0.2s */'
    expect(motionLiterals(css)).toEqual([])
  })

  it('exempts a whole declaration under a token-exempt comment', () => {
    const css = [
      '  /* token-exempt: matches the OS animation */',
      '  transition:',
      '    opacity 0.2s ease;',
      '  animation: pop 0.3s;'
    ].join('\n')
    expect(literalsOf(css)).toEqual(['0.3s'])
  })
})
