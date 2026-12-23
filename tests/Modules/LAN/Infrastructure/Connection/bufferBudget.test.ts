import { describe, expect, it } from 'vitest'
import { bufferBudget } from '../../../../../src/Modules/LAN/Infrastructure/Connection/bufferBudget'

describe('bufferBudget', () => {
  it('grants bytes up to the most it may hold, and nothing past it', () => {
    const budget = bufferBudget(100)
    expect(budget.isGranted(60)).toBe(true)
    expect(budget.isGranted(41)).toBe(false)
    expect(budget.isGranted(40)).toBe(true)
    expect(budget.isGranted(1)).toBe(false)
  })

  it('counts nothing it turned away, and grants again what was given back', () => {
    const budget = bufferBudget(100)
    budget.isGranted(100)
    budget.isGranted(50)
    budget.release(30)
    expect(budget.isGranted(31)).toBe(false)
    expect(budget.isGranted(30)).toBe(true)
  })

  it('never goes below nothing held, whatever is given back', () => {
    const budget = bufferBudget(100)
    budget.release(500)
    expect(budget.isGranted(101)).toBe(false)
    expect(budget.isGranted(100)).toBe(true)
  })
})
