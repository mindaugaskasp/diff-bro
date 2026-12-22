import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useImageExportStore } from '../../../../src/App/RendererProcess/ImageExport/useImageExportStore'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { cameraScroller } from '../../../../src/Modules/ImageExport/renderer'
import { t } from '../../../../src/Shared/Ui/Locale/t'
import { recordingApi } from '../recordingApi'

const SHOWN = { dataUrl: 'data:image/png;base64,', width: 400, height: 300, isTruncated: false }
const BOX = { left: 0, top: 0, width: 400, height: 300, bottom: 300 }
const answering = (answer: unknown) => async (): Promise<unknown> => Promise.resolve(answer)

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  vi.stubGlobal('requestAnimationFrame', (step: () => void): void => {
    queueMicrotask(step)
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  cameraScroller.register(null)
  document.body.replaceChildren()
})

// A comparison column on the page, and a viewer that fits it in one shot.
function columnOnScreen(): void {
  const column = document.createElement('div')
  column.className = 'content'
  Reflect.set(column, 'getBoundingClientRect', () => BOX)
  document.body.append(column)
  cameraScroller.register({
    contentHeight: () => 300,
    viewportHeight: () => 300,
    scrollTop: () => 0,
    scrollTo: (): void => undefined,
    selection: () => null,
    viewportElement: () => column
  })
}

describe('useImageExportStore preview', () => {
  it('copies, saves and lets go of the picture through main, and says so', async () => {
    const api = recordingApi({
      copyImage: answering({ ok: true, value: {} }),
      saveImage: answering({ ok: true, value: { path: '/a.png' } })
    })
    const camera = useImageExportStore()
    await camera.copy()
    await camera.save()
    camera.close()
    expect(api.calls.map((call) => call.channel)).toEqual(['copyImage', 'saveImage', 'forgetImage'])
    expect(useDiffStore().notice).toBe(t('imageExportNotices.savedTo', { path: '/a.png' }))
  })
})

describe('useImageExportStore comparisons', () => {
  it('says there is nothing to photograph before two sides are on screen', async () => {
    recordingApi()
    await useImageExportStore().exportCurrent()
    expect(useDiffStore().notice).toBe(t('imageExportNotices.nothingToExportYet'))
  })

  it('photographs a saved diff in the app view, then puts the live one back', async () => {
    const payload = JSON.stringify({ mode: 'paste', pasteLeft: 'saved' })
    const api = recordingApi({
      sealText: answering({ ok: true, value: { iv: 'iv', data: 'sealed' } }),
      openText: answering({ ok: true, value: payload }),
      captureImage: answering({ ok: true, value: SHOWN })
    })
    const id = await useVaultStore().save('Saved diff', null, {})
    columnOnScreen()
    const camera = useImageExportStore()
    await camera.exportSaved('no-such-diff')
    await camera.exportSaved(id ?? '')
    expect(camera.picture?.name).toBe('Saved diff')
    expect(api.callsTo('captureImage')).toEqual([
      [{ rect: { x: 0, y: 0, width: 400, height: 300 } }]
    ])
    expect(useDiffStore().diffSaved).toBe(false)
  })

  it('refuses a saved diff past its expiry by its row alone, with nothing read', async () => {
    const api = recordingApi({
      sealText: answering({ ok: true, value: { iv: 'iv', data: 'sealed' } })
    })
    const id = await useVaultStore().save('Short lived', 1, {})
    Object.assign(useVaultStore().entries[0] ?? {}, { expiresAt: Date.now() - 1 })
    const camera = useImageExportStore()
    const refused = camera.exportSaved(id ?? '')
    expect(camera.isPending).toBe(false)
    await refused
    expect(useDiffStore().notice).toBe(t('imageExportNotices.thisSavedDiffHasExpired'))
    expect(api.callsTo('openText')).toEqual([])
  })
})

describe('useImageExportStore snippets', () => {
  it('draws no secret snippet, and none that will not open', async () => {
    recordingApi({ sealText: answering({ ok: true, value: { iv: 'iv', data: 'sealed' } }) })
    const snippets = useSnippetStore()
    const id = await snippets.create({ name: 'note', content: 'echo 1', language: 'shell' })
    const camera = useImageExportStore()
    await camera.exportSnippet('no-such-snippet')
    await camera.exportSnippet(id ?? '')
    const unopened = useDiffStore().notice
    Object.assign(snippets.entries[0] ?? {}, { secret: true })
    await camera.exportSnippet(id ?? '')
    expect([unopened, useDiffStore().notice]).toEqual([
      t('imageExportNotices.thatSnippetCouldNotBe'),
      t('imageExportNotices.hiddenSnippetsCanTBe')
    ])
  })
})
