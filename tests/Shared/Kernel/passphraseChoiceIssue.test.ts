import { describe, expect, it } from 'vitest'
import { passphraseChoiceIssue } from '../../../src/Shared/Kernel/passphraseChoiceIssue'

const issueOf = (passphrase: string, repeated: string): string | null =>
  passphraseChoiceIssue({ passphrase, repeated })

describe('passphraseChoiceIssue', () => {
  it('finds none in a long enough passphrase typed the same twice', () => {
    expect(issueOf('correct horse', 'correct horse')).toBeNull()
  })

  it('names a mismatch, down to case and a trailing space', () => {
    expect(issueOf('correct horse', 'correct hors')).toBe('mismatch')
    expect(issueOf('correct horse', 'Correct horse')).toBe('mismatch')
    expect(issueOf('correct horse', 'correct horse ')).toBe('mismatch')
  })

  it('names a matching pair that is too short, the empty pair included', () => {
    expect(issueOf('short', 'short')).toBe('too-short')
    expect(issueOf('', '')).toBe('too-short')
  })

  it('names the mismatch first when a short passphrase is also repeated wrongly', () => {
    expect(issueOf('short', 'shor')).toBe('mismatch')
  })
})
