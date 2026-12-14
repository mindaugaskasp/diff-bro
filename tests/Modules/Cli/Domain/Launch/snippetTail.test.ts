import { describe, expect, it } from 'vitest'
import { snippetTail } from '../../../../../src/Modules/Cli/Domain/Launch/snippetTail'

describe('snippetTail', () => {
  it('answers the words after create snippet', () => {
    expect(snippetTail(['/app', 'create', 'snippet', '--name', 'Fix'])).toEqual(['--name', 'Fix'])
  })

  it('answers no words for a launch that creates no snippet', () => {
    expect(snippetTail(['/app', 'create', 'diff', '--name', 'Fix'])).toEqual([])
  })
})
