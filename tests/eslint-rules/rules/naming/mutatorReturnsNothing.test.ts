import { mutatorReturnsNothing } from '../../../../eslint-rules/rules/naming/mutatorReturnsNothing.ts'
import { TYPED_SUBJECT, runJavascript, runTyped, runTypescript } from '../../ruleTesters.ts'

const RETURNS = [{ messageId: 'returnsValue' }]

runTypescript('naming/mutator-returns-nothing', mutatorReturnsNothing, {
  valid: [
    'class Theme { public setTheme(name: string): void {} }',
    'class Theme { public async markSaved(): Promise<void> {} }',
    'class Tags { public addTag(tag: Tag): Result<Tag, TagError> { return ok(tag) } }',
    'class Tags { public removeTag(tag: Tag): Promise<Result<Tag, TagError>> { return save(tag) } }',
    'function addDays(date: Date, days: number): Date { return date }',
    'class Tags { public tagNames(): string[] { return [] } }'
  ],
  invalid: [
    {
      code: 'class Theme { public setTheme(name: string): string { return name } }',
      errors: RETURNS
    },
    { code: 'class Pins { public togglePin(): boolean { return true } }', errors: RETURNS },
    {
      code: 'class Tags { public async addTag(tag: Tag): Promise<Tag> { return tag } }',
      errors: RETURNS
    },
    { code: 'interface Hints { dismissFormatHint(): number }', errors: RETURNS },
    { code: 'class Tags { public clear(): Tag[] { return [] } }', errors: RETURNS }
  ]
})

runTyped('naming/mutator-returns-nothing (type-aware)', mutatorReturnsNothing, {
  valid: [
    {
      filename: TYPED_SUBJECT,
      code: 'type Done = void\nexport class Theme { public setTheme(): Done {} }'
    }
  ],
  invalid: [
    {
      filename: TYPED_SUBJECT,
      code: 'type Name = string\nexport class Theme { public setTheme(): Name { return "dim" } }',
      errors: RETURNS
    }
  ]
})

runJavascript('naming/mutator-returns-nothing (untyped)', mutatorReturnsNothing, {
  valid: ['const actions = { setTheme(name) { this.theme = name } }'],
  invalid: [
    {
      code: 'const actions = { setTheme(name) { this.theme = name; return this.theme } }',
      errors: RETURNS
    }
  ]
})
