import { type ComputedRef, type Ref, computed, ref, watch } from 'vue'
import { MIN_PASSPHRASE_LENGTH } from '../../Kernel/minPassphraseLength'
import {
  type PassphraseChoiceIssue,
  passphraseChoiceIssue
} from '../../Kernel/passphraseChoiceIssue'
import { t } from '../Locale/t'

export interface PassphraseChoice {
  readonly passphrase: Ref<string>
  readonly repeated: Ref<string>
  readonly isRevealed: Ref<boolean>
  readonly canSubmit: ComputedRef<boolean>
  // Empty until the repeat was typed in.
  readonly issueText: ComputedRef<string>
  readonly clear: () => void
}

const issueTextOf = (issue: PassphraseChoiceIssue): string =>
  issue === 'mismatch'
    ? t('passphrase.mismatch')
    : t('passphrase.tooShort', { count: MIN_PASSPHRASE_LENGTH })

// A passphrase being typed: once to open a file, twice to make one.
export function usePassphraseChoice(isChoosing: () => boolean): PassphraseChoice {
  const passphrase = ref('')
  const repeated = ref('')
  const isRevealed = ref(false)
  const isRepeatEdited = ref(false)
  watch(repeated, (typed) => {
    if (typed !== '') isRepeatEdited.value = true
  })
  const issue = computed(() =>
    isChoosing()
      ? passphraseChoiceIssue({ passphrase: passphrase.value, repeated: repeated.value })
      : null
  )
  const issueText = computed(() =>
    isRepeatEdited.value && issue.value !== null ? issueTextOf(issue.value) : ''
  )
  function clear(): void {
    for (const typed of [passphrase, repeated]) typed.value = ''
    isRevealed.value = false
    isRepeatEdited.value = false
  }
  return {
    passphrase,
    repeated,
    isRevealed,
    canSubmit: computed(() => passphrase.value !== '' && issue.value === null),
    issueText,
    clear
  }
}
