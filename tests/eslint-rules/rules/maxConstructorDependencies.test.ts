import { maxConstructorDependencies } from '../../../eslint-rules/rules/maxConstructorDependencies.ts'
import { runTypescript } from '../ruleTesters.ts'

const dependencies = (count: number): string =>
  [...Array.from({ length: count }).keys()]
    .map((index) => `private readonly port${String(index)}: Port`)
    .join(', ')

runTypescript('max-constructor-dependencies', maxConstructorDependencies, {
  valid: [
    `class Service { public constructor(${dependencies(4)}) {} }`,
    'class Service { public run(first: Port, second: Port, third: Port, fourth: Port, fifth: Port): void {} }'
  ],
  invalid: [
    {
      code: `class Service { public constructor(${dependencies(5)}) {} }`,
      errors: [{ messageId: 'tooMany', data: { count: 5, max: 4 } }]
    },
    {
      code: `class Service { public constructor(${dependencies(2)}) {} }`,
      options: [{ max: 1 }],
      errors: [{ messageId: 'tooMany' }]
    }
  ]
})
