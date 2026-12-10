import { describe, expect, it } from 'vitest'
import { PRE_PUSH_STEPS, isSupportedNode, preCommitSteps } from '../../scripts/lib/hookSteps.mjs'

const stepNamed = (staged: string[], name: string): string[] | undefined =>
  preCommitSteps(staged).find((step) => step.name === name)?.args

describe('preCommitSteps', () => {
  it('always checks that no JavaScript file was added', () => {
    expect(preCommitSteps([]).map((step) => step.name)).toEqual(['js remaining'])
  })

  it('sends TypeScript to oxlint, ESLint and Prettier', () => {
    const staged = ['eslint-rules/plugin.ts']
    expect(stepNamed(staged, 'oxlint')).toContain('eslint-rules/plugin.ts')
    expect(stepNamed(staged, 'eslint')).toContain('eslint-rules/plugin.ts')
    expect(stepNamed(staged, 'prettier')).toContain('eslint-rules/plugin.ts')
  })

  it('keeps legacy JavaScript away from oxlint, which holds no rule for it', () => {
    expect(stepNamed(['src/main/kdf.js'], 'oxlint')).toBeUndefined()
  })

  it('measures naming debt on legacy JavaScript and legacy components only', () => {
    const staged = ['src/main/kdf.js', 'src/renderer/src/App.vue', 'eslint-rules/plugin.ts']
    expect(stepNamed(staged, 'naming debt')).toEqual([
      'src/main/kdf.js',
      'src/renderer/src/App.vue'
    ])
  })

  it('sends a component under the new layout to oxlint', () => {
    expect(stepNamed(['src/Modules/Vault/Renderer/Components/EntryRow.vue'], 'oxlint')).toContain(
      'src/Modules/Vault/Renderer/Components/EntryRow.vue'
    )
  })

  it('holds only the formatted scope to Prettier', () => {
    const staged = ['scripts/check-unused.mjs', 'docs/standards.md', 'eslint.config.mjs']
    expect(stepNamed(staged, 'prettier')).toEqual(['--check', 'eslint.config.mjs'])
  })

  it('lints a script but leaves a document alone', () => {
    const staged = ['scripts/check-unused.mjs', 'docs/standards.md']
    expect(stepNamed(staged, 'eslint')?.at(-1)).toBe('scripts/check-unused.mjs')
  })

  it('never passes a build artefact to a linter', () => {
    expect(preCommitSteps(['build/main/index.js']).map((step) => step.name)).toEqual([
      'js remaining'
    ])
  })
})

describe('PRE_PUSH_STEPS', () => {
  it('runs types, architecture, unused code and unit tests, in that order', () => {
    expect(PRE_PUSH_STEPS.map((step) => step.name)).toEqual([
      'types',
      'architecture',
      'unused code',
      'unit tests'
    ])
  })
})

describe('isSupportedNode', () => {
  it.each([
    ['22.18.0', true],
    ['22.23.4', true],
    ['24.0.0', true],
    ['22.17.1', false],
    ['20.19.0', false]
  ])('%s → %s', (version, isSupported) => {
    expect(isSupportedNode(version)).toBe(isSupported)
  })
})
