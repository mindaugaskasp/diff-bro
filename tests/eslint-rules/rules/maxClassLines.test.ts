import { maxClassLines } from '../../../eslint-rules/rules/maxClassLines.ts'
import { runTypescript } from '../ruleTesters.ts'

const classOf = (lines: number): string => `class Tally {\n${'\n'.repeat(lines - 2)}}`

runTypescript('max-class-lines', maxClassLines, {
  valid: [classOf(150), { code: classOf(5), options: [{ max: 5 }] }],
  invalid: [
    { code: classOf(151), errors: [{ messageId: 'tooLong', data: { lines: 151, max: 150 } }] },
    { code: classOf(6), options: [{ max: 5 }], errors: [{ messageId: 'tooLong' }] }
  ]
})
