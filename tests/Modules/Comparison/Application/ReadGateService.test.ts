import { describe, expect, it } from 'vitest'
import { ReadGateService } from '../../../../src/Modules/Comparison/Application/ReadGateService'
import { paths } from './comparisonWorld'

describe('ReadGateService', () => {
  it('reads nothing until something vouches for it', () => {
    const gate = new ReadGateService(paths)
    expect(gate.mayRead('/a.txt')).toBe(false)
    gate.allow('/a.txt')
    expect(gate.mayRead('/a.txt')).toBe(true)
  })

  it('knows a path by its one spelling', () => {
    const gate = new ReadGateService(paths)
    gate.allow('/Notes/A.txt')
    expect(gate.mayRead('/notes/a.TXT')).toBe(true)
  })

  it.each([[undefined], [null], [''], [7], [{}]])('neither allows nor reads %j', (path) => {
    const gate = new ReadGateService(paths)
    gate.allow(path)
    expect(gate.mayRead(path)).toBe(false)
  })

  it('never reads inside the profile folder, allowed or not', () => {
    const gate = new ReadGateService(paths)
    gate.allow('/profile/vault.key')
    expect(gate.mayRead('/profile/vault.key')).toBe(false)
  })

  it('forgets the oldest of sixty-five, and a path allowed again is the newest', () => {
    const gate = new ReadGateService(paths)
    gate.allow('/first')
    gate.allow('/second')
    for (let extra = 0; extra < 62; extra += 1) gate.allow(`/extra-${extra.toString()}`)
    gate.allow('/first')
    gate.allow('/one-more')
    expect([gate.mayRead('/first'), gate.mayRead('/second')]).toEqual([true, false])
    expect(gate.mayRead('/extra-0')).toBe(true)
  })
})
