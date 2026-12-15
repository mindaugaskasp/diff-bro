import { describe, expect, it } from 'vitest'
import { gitToolRefusal } from '../../../../src/Modules/Settings/Renderer/gitToolRefusal'

describe('why git was not set up', () => {
  it('names each refusal main has a code for', () => {
    expect(gitToolRefusal('git-missing')).toBe('git is not on your PATH.')
    expect(gitToolRefusal('occupied')).toBe('A different diffbro-git exists there.')
    expect(gitToolRefusal('git-refused')).toBe('git refused the configuration.')
  })

  it('passes the system’s own message on', () => {
    expect(gitToolRefusal('EACCES')).toBe('EACCES')
  })

  it('says the configuration failed where main said nothing', () => {
    expect(gitToolRefusal('')).toBe('Could not change the git configuration.')
  })
})
