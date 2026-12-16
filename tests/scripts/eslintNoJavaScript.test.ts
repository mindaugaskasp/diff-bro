import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

async function ruleIdsFor(file: string, source: string): Promise<(string | null)[]> {
  const [report] = await new ESLint().lintText(source, { filePath: file })
  return (report?.messages ?? []).map((message) => message.ruleId)
}

describe('a JavaScript file under src/, tests/ or scripts/', () => {
  it.each([
    'src/App/RendererProcess/probe.js',
    'src/Modules/Vault/Domain/probe.mjs',
    'tests/probe.cjs',
    'tests/Shared/probe.jsx',
    'scripts/probe.mjs',
    'scripts/lib/probe.cjs'
  ])('%s fails lint', async (file) => {
    expect(await ruleIdsFor(file, 'export const probe = 1\n')).toContain('no-restricted-syntax')
  })

  it('cannot be excused by a disable comment', async () => {
    const source = '/* eslint-disable */\nexport const probe = 1\n'
    expect(await ruleIdsFor('src/App/RendererProcess/probe.js', source)).toContain(
      'no-restricted-syntax'
    )
  })

  it('leaves a file outside them alone', async () => {
    expect(await ruleIdsFor('design/probe.mjs', 'export const probe = 1\n')).toEqual([])
  })
})
