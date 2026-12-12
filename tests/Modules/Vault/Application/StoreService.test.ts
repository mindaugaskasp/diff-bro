import { describe, expect, it } from 'vitest'
import { StoreService } from '../../../../src/Modules/Vault/Application/StoreService'

function serviceOver(kept: Map<string, string>): { service: StoreService; offers: string[] } {
  const offers: string[] = []
  const files = {
    text: (name: string): string | null => kept.get(name) ?? null,
    keep: (name: string, contents: string): void => void kept.set(name, contents)
  }
  return { service: new StoreService(files, () => void offers.push('backup')), offers }
}

describe('StoreService', () => {
  it('keeps and gives back the text of a store', () => {
    const kept = new Map<string, string>()
    const { service } = serviceOver(kept)
    service.keep('theme', '{"theme":"nord"}')
    expect(service.text('theme')).toBe('{"theme":"nord"}')
    expect(service.text('sidebar')).toBeNull()
  })

  it.each(['trusted-keys', '../vault', 'vault.json', '', 7, null, undefined, ['vault']])(
    'gives nothing for %j, which is not a store',
    (name) => {
      const { service } = serviceOver(
        new Map([
          ['trusted-keys', 'secret'],
          ['vault', 'x']
        ])
      )
      expect(service.text(name)).toBeNull()
    }
  )

  it('keeps nothing under a name that is not a store', () => {
    const kept = new Map<string, string>()
    const { service, offers } = serviceOver(kept)
    service.keep('trusted-keys', '[]')
    service.keep('../vault', '{}')
    expect([...kept.keys()]).toEqual([])
    expect(offers).toEqual([])
  })

  it('offers a backup when saved items are kept, and for no other store', () => {
    const { service, offers } = serviceOver(new Map())
    service.keep('vault', '{}')
    service.keep('snippets', '{}')
    service.keep('settings', '{}')
    service.keep('session', '{}')
    expect(offers).toEqual(['backup', 'backup'])
  })

  it('reads the settings a window kept', () => {
    const { service } = serviceOver(new Map([['settings', '{"locale":"lt"}']]))
    expect(service.settings()).toEqual({ locale: 'lt' })
  })

  it.each([undefined, 'not json', 'null', '', '0', 'false', '"text"'])(
    'reads settings of %j as none',
    (text) => {
      const kept = new Map(text === undefined ? [] : [['settings', text]])
      expect(serviceOver(kept).service.settings()).toEqual({})
    }
  )
})
