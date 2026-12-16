import { describe, expect, it } from 'vitest'
import {
  PRE_PUSH_STEPS,
  isSupportedNode,
  preCommitSteps,
  stepEnv
} from '../../scripts/lib/hookSteps.ts'

const stepNamed = (staged: string[], name: string): readonly string[] | undefined =>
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
    expect(stepNamed(['e2e/fixtures.mjs'], 'oxlint')).toBeUndefined()
  })

  it('lints a root config written as .mts', () => {
    expect(stepNamed(['playwright.config.mts'], 'oxlint')).toContain('playwright.config.mts')
    expect(stepNamed(['playwright.config.mts'], 'eslint')).toContain('playwright.config.mts')
  })

  it('sends a component under the new layout to oxlint', () => {
    expect(stepNamed(['src/Modules/Vault/Renderer/Components/EntryRow.vue'], 'oxlint')).toContain(
      'src/Modules/Vault/Renderer/Components/EntryRow.vue'
    )
  })

  it('holds only the formatted scope to Prettier', () => {
    const staged = [
      'design/render/121-proposals.render.mjs',
      'docs/standards.md',
      'eslint.config.ts',
      'playwright.config.mts'
    ]
    expect(stepNamed(staged, 'prettier')).toEqual([
      '--check',
      'eslint.config.ts',
      'playwright.config.mts'
    ])
  })

  it('holds a script to Prettier, as `npm run format` writes it', () => {
    expect(stepNamed(['scripts/checkUnused.ts'], 'prettier')).toEqual([
      '--check',
      'scripts/checkUnused.ts'
    ])
  })

  it('lints a script but leaves a document alone', () => {
    const staged = ['scripts/checkUnused.ts', 'docs/standards.md']
    expect(stepNamed(staged, 'eslint')?.at(-1)).toBe('scripts/checkUnused.ts')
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

describe('stepEnv', () => {
  it('drops what git hands a hook, so a step that runs git acts on its own repository', () => {
    const inherited = {
      PATH: '/usr/bin',
      HOME: '/home/me',
      GIT_DIR: '/repo/.git/worktrees/agent',
      GIT_INDEX_FILE: '/repo/.git/worktrees/agent/index',
      GIT_WORK_TREE: '/repo',
      GIT_PREFIX: ''
    }
    expect(stepEnv(inherited)).toEqual({ PATH: '/usr/bin', HOME: '/home/me' })
  })

  it('keeps a variable that only mentions git', () => {
    expect(stepEnv({ MY_GIT_HELPER: 'x' })).toEqual({ MY_GIT_HELPER: 'x' })
  })
})
