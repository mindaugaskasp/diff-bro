import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { eslintJsonCommand } from '../../scripts/lib/eslintRun.mjs'

const rawTextGuard = (): { command: string; args: string[] } =>
  eslintJsonCommand({ config: 'eslint.i18n.mjs', targets: ['src/renderer/src'] })

// `npx` is a .cmd on Windows, which execFileSync cannot spawn: the release died on JSON.parse(undefined).
describe('eslintJsonCommand', () => {
  it('spawns node itself, not a shell wrapper', () => {
    expect(rawTextGuard().command).toBe(process.execPath)
  })

  it('never goes through npx, which is a .cmd on Windows', () => {
    const { command, args } = rawTextGuard()
    expect([command, ...args].some((part) => part.includes('npx'))).toBe(false)
  })

  it('points at an eslint entry script that actually exists', () => {
    const entry = rawTextGuard().args[0] ?? ''
    expect(entry).toMatch(/eslint[\\/]bin[\\/]eslint\.js$/)
    expect(existsSync(entry)).toBe(true)
  })

  it('keeps the flags the guard depends on, and its targets', () => {
    const { args } = rawTextGuard()
    expect(args).toContain('--no-config-lookup')
    expect(args).toContain('eslint.i18n.mjs')
    expect(args).toContain('src/renderer/src')
    expect(args[args.indexOf('-f') + 1]).toBe('json')
  })
})
