import { describe, expect, it } from 'vitest'
import { StoreService } from '../../../../src/Modules/Vault/Application/StoreService'

interface Over {
  readonly service: StoreService
  readonly offers: string[]
  readonly reads: string[]
  readonly landings: (() => void)[]
}

function serviceOver(kept: Map<string, string>, isSlow = false): Over {
  const offers: string[] = []
  const reads: string[] = []
  const landings: (() => void)[] = []
  const files = {
    text: (name: string): string | null => {
      reads.push(name)
      return kept.get(name) ?? null
    },
    keep: async (name: string, contents: string): Promise<void> => {
      kept.set(name, contents)
      if (isSlow) await new Promise<void>((resolve) => landings.push(resolve))
    },
    isSettled: (): boolean => landings.length === 0,
    settle: async (): Promise<void> => {
      for (const land of landings.splice(0)) land()
      return Promise.resolve()
    }
  }
  const service = new StoreService(files, () => void offers.push('backup'))
  return { service, offers, reads, landings }
}

describe('StoreService', () => {
  it('keeps and gives back the text of a store', async () => {
    const kept = new Map<string, string>()
    const { service } = serviceOver(kept)
    await service.keep('theme', '{"theme":"nord"}')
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

  it('keeps nothing under a name that is not a store', async () => {
    const kept = new Map<string, string>()
    const { service, offers } = serviceOver(kept)
    await service.keep('trusted-keys', '[]')
    await service.keep('../vault', '{}')
    expect([...kept.keys()]).toEqual([])
    expect(offers).toEqual([])
  })

  it('offers a backup when saved items are kept, and for no other store', async () => {
    const { service, offers } = serviceOver(new Map())
    await service.keep('vault', '{}')
    await service.keep('snippets', '{}')
    await service.keep('settings', '{}')
    await service.keep('session', '{}')
    expect(offers).toEqual(['backup', 'backup'])
  })

  it('offers the backup only once the save has landed, so the backup reads what was saved', async () => {
    const { service, offers, landings } = serviceOver(new Map(), true)
    const keeping = service.keep('vault', '{}')
    await Promise.resolve()
    expect(offers).toEqual([])
    for (const land of landings) land()
    await keeping
    expect(offers).toEqual(['backup'])
  })

  it('reads the settings file once, until settings are kept again or the folder moves', async () => {
    const kept = new Map([['settings', '{"locale":"lt"}']])
    const { service, reads } = serviceOver(kept)
    expect([service.settings(), service.settings()]).toEqual([{ locale: 'lt' }, { locale: 'lt' }])
    expect(reads).toEqual(['settings'])
    await service.keep('session', '{}')
    service.settings()
    expect(reads).toEqual(['settings'])
    await service.keep('settings', '{"locale":"en"}')
    expect(service.settings()).toEqual({ locale: 'en' })
    kept.set('settings', '{"locale":"en-XA"}')
    service.forgetSettings()
    expect(service.settings()).toEqual({ locale: 'en-XA' })
    expect(reads).toEqual(['settings', 'settings', 'settings'])
  })

  it('says whether a save is still to land, and lets it', async () => {
    const { service } = serviceOver(new Map(), true)
    expect(service.hasUnwritten()).toBe(false)
    const keeping = service.keep('session', '{}')
    expect(service.hasUnwritten()).toBe(true)
    await service.settle()
    await keeping
    expect(service.hasUnwritten()).toBe(false)
  })

  it('reads settings kept a moment ago, before they have landed', () => {
    const { service } = serviceOver(new Map([['settings', '{"locale":"lt"}']]), true)
    service.settings()
    void service.keep('settings', '{"locale":"en"}')
    expect(service.settings()).toEqual({ locale: 'en' })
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
