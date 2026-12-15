import { maxPublicMethods } from '../../../eslint-rules/rules/maxPublicMethods.ts'
import { runTypescript } from '../ruleTesters.ts'

const methods = (count: number, access: string): string =>
  [...Array.from({ length: count }).keys()]
    .map((index) => `${access} step${String(index)}(): void {}`)
    .join('\n')

runTypescript('max-public-methods', maxPublicMethods, {
  valid: [
    `class Tally { ${methods(7, 'public')} }`,
    `class Tally { public constructor() {}\n${methods(7, 'public')}\n${methods(4, 'private')}\n#hidden(): void {} }`,
    `class Tally { ${methods(7, 'public')}\npublic get total(): number { return 1 } }`
  ],
  invalid: [
    {
      code: `class Tally { ${methods(8, 'public')} }`,
      errors: [{ messageId: 'tooMany', data: { count: 8, max: 7 } }]
    },
    { code: `class Tally { ${methods(8, '')} }`, errors: [{ messageId: 'tooMany' }] },
    {
      code: `class Tally { ${methods(3, 'public')} }`,
      options: [{ max: 2 }],
      errors: [{ messageId: 'tooMany' }]
    }
  ]
})
