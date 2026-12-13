import { type ComputedRef, type Ref, computed } from 'vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { keyNameLength } from '../Domain/KeyName/keyNameLength'
import { keyNameProblem } from '../Domain/KeyName/keyNameProblem'
import { MAX_KEY_NAME } from '../Domain/KeyName/maxKeyName'
import { nameHolder } from '../Domain/KeyName/nameHolder'
import { normalizeKeyName } from '../Domain/KeyName/normalizeKeyName'

interface Named {
  readonly fingerprint: string
  readonly label: string
}

// The keys a name may clash with, and the key being named, which may keep
// its own.
export interface Clash {
  readonly trustedKeys: () => readonly Named[]
  readonly fingerprint?: (() => string | null | undefined) | undefined
}

export interface KeyNameHint {
  readonly problem: ComputedRef<'empty' | 'too-long' | 'taken' | null>
  readonly count: ComputedRef<string>
  readonly message: ComputedRef<string>
}

// A key name as it is typed: what is wrong with it, said under the field,
// and its length against the limit.
export function useKeyName(name: Ref<string>, clash?: Clash): KeyNameHint {
  const holder = computed(() =>
    clash ? nameHolder(clash.trustedKeys(), name.value, clash.fingerprint?.() ?? null) : null
  )
  const problem = computed(() => keyNameProblem(name.value) ?? (holder.value ? 'taken' : null))
  const count = computed(() =>
    t('keyName.counter', { n: keyNameLength(normalizeKeyName(name.value)), max: MAX_KEY_NAME })
  )
  const said = (found: 'empty' | 'too-long' | 'taken'): string => {
    if (found === 'too-long') return t('keyName.tooLong', { max: MAX_KEY_NAME })
    return found === 'taken'
      ? t('keyName.taken', { name: holder.value?.label ?? '' })
      : t('keyName.empty')
  }
  const message = computed(() => (problem.value === null ? '' : said(problem.value)))
  return { problem, count, message }
}
