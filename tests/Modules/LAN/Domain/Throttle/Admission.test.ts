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

  it('counts an IPv6 /64 as one address, so one machine cannot spread over its own block', () => {
    const open = new Admission()
    const block = ['fe80::1', 'fe80::2', 'fe80:0:0:0:ffff::3', 'fe80::4%en0']
    expect(block.map((remote) => open.isAdmitted(remote))).toEqual([true, true, true, true])
    expect(open.isAdmitted('fe80::5')).toBe(false)
    expect(open.isAdmitted('fe80:0:0:1::5')).toBe(true)
    open.release('fe80::2')
    expect(open.isAdmitted('fe80::6')).toBe(true)
  })

  it('counts a mapped IPv4 address as that address', () => {
    const open = new Admission()
    expect([1, 2, 3, 4].map(() => open.isAdmitted('::ffff:10.0.0.9'))).toEqual([
      true,
      true,
      true,
      true
    ])
    expect(open.isAdmitted('10.0.0.9')).toBe(false)
  })
})
