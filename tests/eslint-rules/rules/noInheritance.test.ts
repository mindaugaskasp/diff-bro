import { noInheritance } from '../../../eslint-rules/rules/noInheritance.ts'
import { TYPED_SUBJECT, runTyped, runTypescript } from '../ruleTesters.ts'

const INHERITS = [{ messageId: 'inherits' }]

runTypescript('no-inheritance', noInheritance, {
  valid: [
    'class VaultEntry {}',
    'class VaultLockedError extends Error {}',
    'abstract class Shape {}\nclass Circle extends Shape {}',
    'abstract class DomainError extends Error {}\nclass VaultLockedError extends DomainError {}'
  ],
  invalid: [
    { code: 'class Shape {}\nclass Circle extends Shape {}', errors: INHERITS },
    {
      code: 'abstract class Shape {}\nabstract class Round extends Shape {}\nclass Circle extends Round {}',
      errors: INHERITS
    },
    { code: 'class Circle extends shapes.Shape {}', errors: INHERITS },
    { code: "import { Shape } from './Shape'\nclass Circle extends Shape {}", errors: INHERITS },
    { code: 'const Circle = class extends Map {}', errors: INHERITS }
  ]
})

runTyped('no-inheritance (type-aware)', noInheritance, {
  valid: [
    {
      filename: TYPED_SUBJECT,
      code: 'export abstract class DomainError extends Error {}\nexport class LockedError extends DomainError {}'
    }
  ],
  invalid: [
    {
      filename: TYPED_SUBJECT,
      code: 'export class Tally extends Map<string, number> {}',
      errors: INHERITS
    }
  ]
})
