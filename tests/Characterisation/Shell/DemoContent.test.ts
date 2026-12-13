import { describe, expect, it } from 'vitest'
import { demoPayloads } from './mainSubject'

const LEFT = {
  name: 'diffbro-demo',
  version: '1.0.0',
  settings: { fontSize: 13, autoSave: false, telemetry: true },
  plugins: ['linter']
}

const RIGHT = {
  name: 'diffbro-demo',
  version: '2.0.0',
  settings: { fontSize: 14, autoSave: true },
  plugins: ['linter', 'spellcheck'],
  experimental: { fastDiff: true }
}

const sidesOf = (): unknown[] =>
  demoPayloads().map((payload): unknown => JSON.parse(payload.content))

describe('the core tour’s sample pair', () => {
  it('is the two config files the start screen names', () => {
    expect(demoPayloads().map((payload) => payload.name)).toEqual([
      'config-v1.json',
      'config-v2.json'
    ])
  })

  it('is valid JSON on both sides, and the two differ', () => {
    const [left, right] = sidesOf()
    expect(left).toHaveProperty('version', '1.0.0')
    expect(right).toHaveProperty('version', '2.0.0')
    expect(right).toHaveProperty('experimental')
  })

  it('carries contents and never a path', () => {
    for (const payload of demoPayloads()) {
      expect(payload.path).toBeNull()
      expect(payload.content).toBeTruthy()
    }
  })

  it('hands out copies, so a caller cannot change the shipped pair', () => {
    const [first] = demoPayloads()
    if (first) first.content = 'changed'
    expect(demoPayloads()[0]?.content).not.toBe('changed')
  })
})

describe('the sample pair’s contents', () => {
  it('is the shipped pair, field for field', () => {
    expect(sidesOf()).toEqual([LEFT, RIGHT])
  })

  it('is two-space indented and ends in a newline', () => {
    for (const payload of demoPayloads()) {
      expect(payload.content.startsWith('{\n  "name"')).toBe(true)
      expect(payload.content.endsWith('}\n')).toBe(true)
    }
  })

  it('carries exactly name, path and content', () => {
    for (const payload of demoPayloads()) {
      expect(Object.keys(payload).toSorted()).toEqual(['content', 'name', 'path'])
    }
  })
})
