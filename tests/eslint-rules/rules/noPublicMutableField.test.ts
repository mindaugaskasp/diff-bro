import { noPublicMutableField } from '../../../eslint-rules/rules/noPublicMutableField.ts'
import { runTypescript } from '../ruleTesters.ts'

const MUTABLE = [{ messageId: 'mutable' }]

runTypescript('no-public-mutable-field', noPublicMutableField, {
  valid: [
    'class Tally { public readonly count = 0 }',
    'class Tally { private count = 0 }',
    'class Tally { protected count = 0 }',
    'class Tally { #count = 0 }',
    'class Tally { public constructor(public readonly count: number, private total: number) {} }',
    'class Tally { public static readonly EMPTY = 0 }'
  ],
  invalid: [
    { code: 'class Tally { public count = 0 }', errors: MUTABLE },
    { code: 'class Tally { count = 0 }', errors: MUTABLE },
    { code: 'class Tally { public static total = 0 }', errors: MUTABLE },
    { code: 'class Tally { public constructor(public count: number) {} }', errors: MUTABLE }
  ]
})
