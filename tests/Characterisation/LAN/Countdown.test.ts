import { describe, expect, it } from 'vitest'
import { countdownText, daysLeft, relativeAge } from './rendererSubject'

const NOW = 1_700_000_000_000
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

describe('the time a code has left', () => {
  it.each([
    [120_000, '2:00'],
    [65_000, '1:05'],
    [59_001, '1:00'],
    [59_000, '0:59'],
    [1, '0:01'],
    [0, '0:00'],
    [-5000, '0:00']
  ])('with %i ms to go reads %s', (left, text) => {
    expect(countdownText(NOW + left, NOW)).toBe(text)
  })
})

describe('the days before something deletes itself', () => {
  it.each([
    [7 * DAY, 7],
    [6 * DAY + 1, 7],
    [DAY, 1],
    [1, 1],
    [0, 1],
    [-DAY, 1]
  ])('with %i ms to go is %i', (left, days) => {
    expect(daysLeft(NOW + left, NOW)).toBe(days)
  })
})

describe('how long ago something arrived', () => {
  it.each([
    [0, { key: 'lan.time.justNow' }],
    [MINUTE - 1, { key: 'lan.time.justNow' }],
    [-MINUTE, { key: 'lan.time.justNow' }],
    [MINUTE, { key: 'lan.time.minutes', count: 1 }],
    [HOUR - 1, { key: 'lan.time.minutes', count: 59 }],
    [HOUR, { key: 'lan.time.hours', count: 1 }],
    [DAY - 1, { key: 'lan.time.hours', count: 23 }],
    [DAY, { key: 'lan.time.days', count: 1 }],
    [9 * DAY + HOUR, { key: 'lan.time.days', count: 9 }]
  ])('%i ms ago reads %j', (ago, age) => {
    expect(relativeAge(NOW - ago, NOW)).toEqual(age)
  })
})
