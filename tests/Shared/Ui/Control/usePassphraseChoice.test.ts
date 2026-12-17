import { describe, expect, it } from 'vitest'
import { effectScope, nextTick } from 'vue'
import {
  type PassphraseChoice,
  usePassphraseChoice
} from '../../../../src/Shared/Ui/Control/usePassphraseChoice'

const LONG_ENOUGH = 'correct horse'

function choiceFor(isChoosing: boolean): PassphraseChoice {
  const made = effectScope().run(() => usePassphraseChoice(() => isChoosing))
  if (!made) throw new Error('the scope made no choice')
  return made
}

async function typeBoth(choice: PassphraseChoice, first: string, second: string): Promise<void> {
  const { passphrase, repeated } = choice
  passphrase.value = first
  repeated.value = second
  await nextTick()
}

describe('usePassphraseChoice opening a file', () => {
  it('takes any passphrase that is not empty, with no repeat', async () => {
    const choice = choiceFor(false)
    expect(choice.canSubmit.value).toBe(false)
    await typeBoth(choice, 'abc', '')
    expect(choice.canSubmit.value).toBe(true)
    expect(choice.issueText.value).toBe('')
  })
})

describe('usePassphraseChoice making a file', () => {
  it('waits for the repeat to match', async () => {
    const choice = choiceFor(true)
    await typeBoth(choice, LONG_ENOUGH, '')
    expect(choice.canSubmit.value).toBe(false)
    await typeBoth(choice, LONG_ENOUGH, LONG_ENOUGH)
    expect(choice.canSubmit.value).toBe(true)
    expect(choice.issueText.value).toBe('')
  })

  it('says nothing of a mismatch until the repeat was typed in', async () => {
    const choice = choiceFor(true)
    await typeBoth(choice, LONG_ENOUGH, '')
    expect(choice.issueText.value).toBe('')
    await typeBoth(choice, LONG_ENOUGH, 'correct hoarse')
    expect(choice.issueText.value).toBe("Passphrases don't match")
    expect(choice.canSubmit.value).toBe(false)
  })

  it('keeps saying it once the repeat is emptied again', async () => {
    const choice = choiceFor(true)
    await typeBoth(choice, LONG_ENOUGH, 'c')
    await typeBoth(choice, LONG_ENOUGH, '')
    expect(choice.issueText.value).toBe("Passphrases don't match")
  })

  it('says a matching pair is too short', async () => {
    const choice = choiceFor(true)
    await typeBoth(choice, 'short', 'short')
    expect(choice.canSubmit.value).toBe(false)
    expect(choice.issueText.value).toBe('Passphrase must be at least 8 characters.')
  })

  it('forgets everything when cleared, the edit and the reveal included', async () => {
    const choice = choiceFor(true)
    await typeBoth(choice, LONG_ENOUGH, 'other')
    choice.isRevealed.value = true
    choice.clear()
    await nextTick()
    expect(choice.passphrase.value).toBe('')
    expect(choice.repeated.value).toBe('')
    expect(choice.isRevealed.value).toBe(false)
    expect(choice.issueText.value).toBe('')
    await typeBoth(choice, LONG_ENOUGH, '')
    expect(choice.issueText.value).toBe('')
  })
})
