import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PendingNoticesGateway } from '../../../../../src/Modules/LAN/Infrastructure/Storage/PendingNoticesGateway'
import { ANA, BEN, NOW } from '../../fakes'

const WEEK = 7 * 24 * 60 * 60 * 1000
let root = ''
const notices = new PendingNoticesGateway(() => join(root, 'lan-notices.json'))

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'diffbro-lan-pending-'))
})

afterEach(() => {
  rmSync(root, { force: true, recursive: true })
})

describe('PendingNoticesGateway', () => {
  it('keeps one notice per recipient, and hands each over once', () => {
    notices.keep(ANA, { at: NOW, sig: 'first' }, NOW)
    notices.keep(ANA, { at: NOW, sig: 'second' }, NOW)
    notices.keep(BEN, { at: NOW, sig: 'other' }, NOW)
    expect(notices.take(ANA, NOW)).toEqual({ at: NOW, sig: 'second' })
    expect(notices.take(ANA, NOW)).toBeNull()
    expect(notices.pending(NOW)).toEqual({ [BEN]: { at: NOW, sig: 'other' } })
  })

  it('drops a notice after a week, and anything in the file that is not one', () => {
    notices.keep(ANA, { at: NOW, sig: 'old' }, NOW)
    expect(notices.take(ANA, NOW + WEEK + 1)).toBeNull()
    writeFileSync(join(root, 'lan-notices.json'), JSON.stringify({ [ANA]: 'text', [BEN]: null }))
    expect(notices.pending(NOW)).toEqual({})
    writeFileSync(join(root, 'lan-notices.json'), '{ nope')
    expect(notices.pending(NOW)).toEqual({})
  })
})
