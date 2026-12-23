import { describe, expect, it } from 'vitest'
import { stateLiterals } from '../../scripts/lib/stateLiterals.ts'

describe('stateLiterals', () => {
  it('passes a layer and an off state that read their tokens', () => {
    const css = [
      '.a {',
      '  z-index: var(--z-dialog);',
      '}',
      '.a:disabled {',
      '  opacity: var(--opacity-off);',
      '}'
    ].join('\n')
    expect(stateLiterals(css)).toEqual([])
  })

  it('flags a literal layer, negative ones too', () => {
    const css = ['.a {', '  z-index: 40;', '}', '.b {', '  z-index: -1;', '}'].join('\n')
    expect(stateLiterals(css)).toEqual([
      { line: 2, text: 'z-index: 40;', kind: 'z-index' },
      { line: 5, text: 'z-index: -1;', kind: 'z-index' }
    ])
  })

  it('flags a literal opacity on every spelling of an off state', () => {
    const selectors = [
      '.a:disabled',
      '.a[disabled]',
      ".a[aria-disabled='true']",
      '.a.disabled',
      '.a.off'
    ]
    const found = selectors.map((selector) =>
      stateLiterals([`${selector} {`, '  opacity: 0.4;', '}'].join('\n'))
    )
    expect(found.map((literals) => literals.map((literal) => literal.kind))).toEqual(
      selectors.map(() => ['disabled-opacity'])
    )
  })

  it('reads the off state from any line of a selector list', () => {
    const css = ['.a:hover,', '.a:disabled,', '.b {', '  color: red;', '  opacity: .5;', '}']
    expect(stateLiterals(css.join('\n'))).toEqual([
      { line: 5, text: 'opacity: .5;', kind: 'disabled-opacity' }
    ])
  })

  it('leaves an opacity that is not an off state, and a whole one that is', () => {
    const css = [
      '.a:hover {',
      '  opacity: 0.75;',
      '}',
      '.offset {',
      '  opacity: 0.2;',
      '}',
      '@keyframes tick {',
      '  50% {',
      '    opacity: 0.45;',
      '  }',
      '}',
      '.a:disabled {',
      '  opacity: 1;',
      '}'
    ].join('\n')
    expect(stateLiterals(css)).toEqual([])
  })

  it('forgets the selector once its rule closes', () => {
    const css = ['.a:disabled {', '  color: red;', '}', '.b {', '  opacity: 0.4;', '}'].join('\n')
    expect(stateLiterals(css)).toEqual([])
  })

  it('honours a token-exempt comment on the line above', () => {
    const css = ['.a {', '  /* token-exempt: above a third-party layer */', '  z-index: 9;', '}']
    expect(stateLiterals(css.join('\n'))).toEqual([])
  })
})
