import { redactHome } from './redactHome'
import { REDACTION_RULES } from './redactionRules'
import { stringOf } from './stringOf'

// The text with paths, accounts and secret-shaped runs replaced.
export function redactSensitive(
  text: unknown,
  { homeDir }: { readonly homeDir?: string | undefined } = {}
): string {
  return REDACTION_RULES.reduce(
    (scrubbed, rule) => rule(scrubbed),
    redactHome(stringOf(text), homeDir)
  )
}
