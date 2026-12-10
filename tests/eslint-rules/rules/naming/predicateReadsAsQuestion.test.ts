import { predicateReadsAsQuestion } from '../../../../eslint-rules/rules/naming/predicateReadsAsQuestion.ts'
import { TYPED_SUBJECT, runJavascript, runTyped, runTypescript } from '../../ruleTesters.ts'

const NOT_QUESTION = [{ messageId: 'notQuestion' }]

runTypescript('naming/predicate-reads-as-question', predicateReadsAsQuestion, {
  valid: [
    'function isSkipped(tab: Tab): boolean { return tab.skipped }',
    'const isSameRect = (first: Rect, second: Rect): boolean => first.top === second.top',
    'function hasSplitPanes(store: Store): boolean { return store.panes > 1 }',
    'function toolRows(): Row[] { return [] }',
    'class Vault { public canOpen(): boolean { return true } }',
    'interface Reader { shouldOpen(entry: Entry): Promise<boolean> }',
    'function isEntry(candidate: unknown): candidate is Entry { return true }'
  ],
  invalid: [
    { code: 'function skipped(tab: Tab): boolean { return tab.skipped }', errors: NOT_QUESTION },
    {
      code: 'const same = (first: Rect, second: Rect): boolean => first.top === second.top',
      errors: NOT_QUESTION
    },
    { code: 'class Vault { public open(): boolean { return true } }', errors: NOT_QUESTION },
    { code: 'interface Reader { ready(): Promise<boolean> }', errors: NOT_QUESTION },
    {
      code: 'function entry(candidate: unknown): candidate is Entry { return true }',
      errors: NOT_QUESTION
    },
    { code: 'function is(candidate: unknown): boolean { return true }', errors: NOT_QUESTION }
  ]
})

runTyped('naming/predicate-reads-as-question (type-aware)', predicateReadsAsQuestion, {
  valid: [
    {
      filename: TYPED_SUBJECT,
      code: 'type Flag = boolean\nexport function isOpen(): Flag { return true }'
    },
    {
      filename: TYPED_SUBJECT,
      code: 'type Size = number\nexport function width(): Size { return 1 }'
    }
  ],
  invalid: [
    {
      filename: TYPED_SUBJECT,
      code: 'type Flag = boolean\nexport function open(): Flag { return true }',
      errors: NOT_QUESTION
    },
    {
      filename: TYPED_SUBJECT,
      code: 'export const finite = (count: number) => Number.isFinite(count)',
      errors: NOT_QUESTION
    }
  ]
})

runJavascript('naming/predicate-reads-as-question (untyped)', predicateReadsAsQuestion, {
  valid: [
    'function isSkipped(tab) { return tab.state === "skipped" }',
    'function label(tab) { return tab.name || "untitled" }',
    'function rows(tab) { if (!tab) return []; return tab.rows }'
  ],
  invalid: [
    { code: 'function skipped(tab) { return tab.state === "skipped" }', errors: NOT_QUESTION },
    {
      code: 'const same = (first, second) => first.id === second.id && !first.stale',
      errors: NOT_QUESTION
    },
    {
      code: 'const store = { changed(tab) { return tab.rows.some((row) => row.dirty) } }',
      errors: NOT_QUESTION
    }
  ]
})
