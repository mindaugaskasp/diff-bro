import { describe, expect, it } from 'vitest'
import { completionFor } from '../../../../../src/Modules/Cli/Domain/Completion/completionFor'

describe('completionFor', () => {
  it('completes nothing when no text was typed at all', () => {
    expect(completionFor(undefined, ['Deploy', 'Deploy now'])).toBe('')
  })

  it('completes as far as every match agrees', () => {
    expect(completionFor('De', ['Deploy', 'Deploy now'])).toBe('ploy')
  })
})
