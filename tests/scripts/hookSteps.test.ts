import { describe, expect, it } from 'vitest'
import { PRE_PUSH_STEPS, isSupportedNode, preCommitSteps } from '../../scripts/lib/hookSteps.mjs'

const stepNamed = (staged: string[], name: string): string[] | undefined =>
  preCommitSteps(staged).find((step) => step.name === name)?.args

describe('preCommitSteps', () => {
  it('runs nothing when nothing is staged', () => {
    expect(preCommitSteps([])).toEqual([])
  })

  it('sends JavaScript under src/ and tests/ to ESLint, which refuses it', () => {
    const staged = ['src/App/RendererProcess/probe.js', 'tests/probe.jsx']
    expect(stepNamed(staged, 'eslint')).toEqual(expect.arrayContaining(staged))
  })

  it('sends TypeScript to oxlint, ESLint and Prettier', () => {
    const staged = ['eslint-rules/plugin.ts']
    expect(stepNamed(staged, 'oxlint')).toContain('eslint-rules/plugin.ts')
    expect(stepNamed(staged, 'eslint')).toContain('eslint-rules/plugin.ts')
    expect(stepNamed(staged, 'prettier')).toContain('eslint-rules/plugin.ts')
  })

  it('keeps JavaScript away from oxlint, which holds no rule for it', () => {
    expect(stepNamed(['scripts/check-unused.mjs'], 'oxlint')).toBeUndefined()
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
    expect(preCommitSteps(['build/main/index.js'])).toEqual([])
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
