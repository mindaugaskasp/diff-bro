import { join } from 'node:path'
import { type Rule, RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import { describe, it } from 'vitest'

RuleTester.describe = describe
RuleTester.it = it
RuleTester.itOnly = it.only

type RuleTests = Parameters<RuleTester['run']>[2]
type RunRule = (name: string, rule: unknown, tests: RuleTests) => void

const FIXTURES = join(import.meta.dirname, 'fixtures')
const TYPED_PROJECT = join(FIXTURES, 'tsconfig.typed.json')

export const TYPED_SUBJECT = join(FIXTURES, 'typedSubject.ts')

// ESLint's own types do not accept a typescript-eslint rule module, though it is one at run time.
function isRuleModule(candidate: unknown): candidate is Rule.RuleModule {
  return typeof candidate === 'object' && candidate !== null && 'create' in candidate
}

function runnerFor(tester: RuleTester): RunRule {
  return (name, rule, tests) => {
    if (!isRuleModule(rule)) throw new TypeError(`${name} is not an ESLint rule`)
    tester.run(name, rule, tests)
  }
}

export const runTypescript = runnerFor(
  new RuleTester({ languageOptions: { parser: tseslint.parser } })
)

// A two-file program: the project service would build the whole tests project per file.
// Under CI=true typescript-eslint infers a single run and never sees each case's code.
export const runTyped = runnerFor(
  new RuleTester({
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        project: TYPED_PROJECT,
        tsconfigRootDir: FIXTURES,
        disallowAutomaticSingleRunInference: true
      }
    }
  })
)

export const runJavascript = runnerFor(new RuleTester())
