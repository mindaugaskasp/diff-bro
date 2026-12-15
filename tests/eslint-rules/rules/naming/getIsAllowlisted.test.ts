import { getIsAllowlisted } from '../../../../eslint-rules/rules/naming/getIsAllowlisted.ts'
import { runTypescript } from '../../ruleTesters.ts'

const NOISY = [{ messageId: 'noisyGet' }]

runTypescript('naming/get-is-allowlisted', getIsAllowlisted, {
  valid: [
    'function toolRows(): Row[] { return [] }',
    'function getIdentity(): Identity { return identity }',
    'class Keys { public get(name: string): Key { return this.keys[name] } }',
    'function getter(): number { return 1 }'
  ],
  invalid: [
    { code: 'function getToolRows(): Row[] { return [] }', errors: NOISY },
    {
      code: 'class Keys { public getKey(name: string): Key { return this.keys[name] } }',
      errors: NOISY
    },
    { code: 'const getTheme = (): string => "dim"', errors: NOISY }
  ]
})
