import { describe, expect, it } from 'vitest'
import { candidatePaths } from '../../../../src/Modules/Runner/Infrastructure/candidatePaths'

describe('candidatePaths', () => {
  it('expands a starred folder that sits right under the root', () => {
    const machine = { platform: 'linux', env: { PATH: '/tools*' }, home: '/h' }
    const listed: string[] = []
    const names = (directory: string): string[] => {
      listed.push(directory)
      return ['tools-b', 'other', 'tools-a']
    }
    const found = candidatePaths({ ...machine, language: 'curl' }, names)
    expect(listed).toEqual(['/'])
    expect(found.slice(0, 2)).toEqual(['/tools-a/curl', '/tools-b/curl'])
  })
})
