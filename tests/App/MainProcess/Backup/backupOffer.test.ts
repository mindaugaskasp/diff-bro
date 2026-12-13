import { describe, expect, it } from 'vitest'
import { BACKUP_OFFER } from '../../../../src/App/MainProcess/Backup/backupOffer'

describe('BACKUP_OFFER', () => {
  it('offers nothing until the Backup module lends its offer, then passes each on', () => {
    const offers: string[] = []
    BACKUP_OFFER.offer()
    expect(offers).toEqual([])
    BACKUP_OFFER.lend(() => offers.push('offered'))
    BACKUP_OFFER.offer()
    BACKUP_OFFER.offer()
    expect(offers).toEqual(['offered', 'offered'])
  })
})
