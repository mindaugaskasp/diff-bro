import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { keepText } from '../../../../src/App/RendererProcess/Persistence/keepText'
import { installStoreFailureNotice } from '../../../../src/App/RendererProcess/Window/installStoreFailureNotice'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { t } from '../../../../src/Shared/Ui/Locale/t'
import { recordingApi } from '../recordingApi'

const pinia = createPinia()
installStoreFailureNotice(pinia)

const answerArrives = async (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  useUiStore(pinia).sidebarNotice = ''
})
afterEach(() => {
  localStorage.clear()
})

describe('a store write the data folder refuses', () => {
  it('is said in the sidebar, once main has answered', async () => {
    const api = recordingApi({ storeSave: async () => Promise.resolve({ error: 'bad-request' }) })
    keepText('vault', '{"entries":[]}')
    await answerArrives()
    expect(api.callsTo('storeSave')).toEqual([['vault', '{"entries":[]}']])
    expect(useUiStore(pinia).sidebarNotice).toBe(t('storeNotices.notSaved'))
  })

  it('says nothing when main kept it', async () => {
    recordingApi({ storeSave: async () => Promise.resolve({ ok: true }) })
    keepText('vault', '{}')
    await answerArrives()
    expect(useUiStore(pinia).sidebarNotice).toBe('')
  })

  it('is kept in the window’s own storage where there is no file store', async () => {
    keepText('vault', '{}')
    await answerArrives()
    expect([localStorage.getItem('diffbro.vault'), useUiStore(pinia).sidebarNotice]).toEqual([
      '{}',
      ''
    ])
  })
})
