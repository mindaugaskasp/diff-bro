import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const tokens = readFileSync('src/Shared/Ui/GlobalStyles/tokens.css', 'utf8')

describe('tokens.css', () => {
  // A sweep of literal font stacks onto var(--font-mono) once caught this file
  // itself, and every mono surface fell back to the inherited sans.
  it('defines --font-mono as a real stack, not as itself', () => {
    const stack = /--font-mono:\s*([^;]+);/.exec(tokens)?.[1]
    expect(stack).toBeDefined()
    expect(stack).not.toContain('var(--font-mono)')
    expect(stack).toMatch(/monospace/)
  })

  it('has no self-referential custom property at all', () => {
    for (const [, name, stated] of tokens.matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
      expect(stated, `${String(name)} refers to itself`).not.toContain(`var(${String(name)})`)
    }
  })
})
