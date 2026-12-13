import { describe, expect, it } from 'vitest'
import { SEALING_INPUTS } from '../../../../src/App/MainProcess/Sharing/sealingInputs'

const reader = { priv: { box: 'BOX' }, pub: { fingerprint: 'ab' } }

describe('SEALING_INPUTS', () => {
  it('seals with nothing but a signer: a signing key and its fingerprint', () => {
    const signer = { priv: { sign: 'SIGN', box: 'BOX' }, fingerprint: 'ab' }
    expect(SEALING_INPUTS.signerOf(signer)).toEqual(signer)
    for (const found of [null, { priv: {}, fingerprint: 'ab' }, { priv: { sign: 'SIGN' } }]) {
      expect(() => SEALING_INPUTS.signerOf(found)).toThrow()
    }
  })

  it('opens with the readers it was handed, or with none when they are not readers', () => {
    expect(SEALING_INPUTS.readersOf([reader])).toEqual([reader])
    expect(SEALING_INPUTS.readersOf(null)).toEqual([])
    expect(SEALING_INPUTS.readersOf([{ pub: { fingerprint: 'ab' } }])).toEqual([])
  })

  it('knows the signers it was handed, or none when they are not a list of records', () => {
    expect(SEALING_INPUTS.signersOf([{ fingerprint: 'ab', label: 'Ana' }])).toEqual([
      { fingerprint: 'ab', label: 'Ana' }
    ])
    expect(SEALING_INPUTS.signersOf('Ana')).toEqual([])
  })
})
