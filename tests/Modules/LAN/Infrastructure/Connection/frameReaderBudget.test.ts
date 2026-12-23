import { describe, expect, it } from 'vitest'
import { bufferBudget } from '../../../../../src/Modules/LAN/Infrastructure/Connection/bufferBudget'
import { encodeFrame } from '../../../../../src/Modules/LAN/Infrastructure/Connection/encodeFrame'
import { frameReader } from '../../../../../src/Modules/LAN/Infrastructure/Connection/frameReader'
import { ANA } from '../../fakes'

const HEADER = { type: 'item', fp: ANA }
const LENGTH_BYTES = 4

// An item's frame up to its body: the header and the length the body is said to have.
function headOf(bodyLength: number): Buffer {
  const head = encodeFrame(HEADER, null)
  head.writeUInt32BE(bodyLength, head.length - LENGTH_BYTES)
  return head
}

describe('frameReader, under a budget shared by every connection', () => {
  it('asks for a body\u2019s bytes before one of them is kept, and refuses what does not fit', () => {
    const budget = bufferBudget(100)
    const first = frameReader(undefined, budget)
    expect(first.push(headOf(60))).toEqual([])
    expect(() => frameReader(undefined, budget).push(headOf(41))).toThrow('buffer-full')
    expect(frameReader(undefined, budget).push(headOf(40))).toEqual([])
  })

  it('gives the bytes back once the frame is whole', () => {
    const budget = bufferBudget(100)
    const reader = frameReader(undefined, budget)
    reader.push(headOf(100))
    expect(reader.push(Buffer.alloc(100))).toHaveLength(1)
    expect(budget.isGranted(100)).toBe(true)
  })

  it('gives back what a frame cut short was holding, once and only once', () => {
    const budget = bufferBudget(100)
    const reader = frameReader(undefined, budget)
    reader.push(headOf(70))
    reader.release()
    reader.release()
    expect(budget.isGranted(100)).toBe(true)
    budget.release(100)
    frameReader(undefined, budget).release()
    expect(budget.isGranted(101)).toBe(false)
  })

  it('asks for nothing when a frame is refused before its body', () => {
    const budget = bufferBudget(100)
    const refusing = frameReader(() => false, budget)
    expect(() => refusing.push(headOf(60))).toThrow('not-accepted')
    expect(budget.isGranted(100)).toBe(true)
  })

  it('is held to no budget when it is handed none', () => {
    expect(frameReader().push(headOf(25 * 1024 * 1024))).toEqual([])
    expect(frameReader().push(headOf(25 * 1024 * 1024))).toEqual([])
    expect(frameReader().push(headOf(25 * 1024 * 1024))).toEqual([])
  })
})
