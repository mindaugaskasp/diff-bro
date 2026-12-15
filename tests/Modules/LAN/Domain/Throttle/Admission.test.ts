import { describe, expect, it } from 'vitest'
import { Admission } from '../../../../../src/Modules/LAN/Domain/Throttle/Admission'

describe('Admission', () => {
  it('admits four from one address, and frees a place when one goes', () => {
    const open = new Admission()
    expect([1, 2, 3, 4].map(() => open.isAdmitted('10.0.0.9'))).toEqual([true, true, true, true])
    expect(open.isAdmitted('10.0.0.9')).toBe(false)
    expect(open.isAdmitted('10.0.0.8')).toBe(true)
    open.release('10.0.0.9')
    expect(open.isAdmitted('10.0.0.9')).toBe(true)
    expect(open.isAdmitted('10.0.0.9')).toBe(false)
  })

  it('never counts below none', () => {
    const open = new Admission()
    open.release('10.0.0.9')
    open.release('10.0.0.9')
    expect([1, 2, 3, 4, 5].map(() => open.isAdmitted('10.0.0.9'))).toEqual([
      true,
      true,
      true,
      true,
      false
    ])
  })
})
