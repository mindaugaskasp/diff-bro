import { describe, expect, it, vi } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import SnippetPassphraseDialog from '../../../../src/App/RendererProcess/Snippets/SnippetPassphraseDialog.vue'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Mounted = ReturnType<typeof mountComponent>
type Pending = ReturnType<typeof useSnippetStore>['pendingExport']

const LONG_ENOUGH = 'correct horse'
const EMPTY_BUNDLE = { snippets: [], tags: {} }

const exportSnippets = vi.fn<Window['api']['exportSnippets']>(async () =>
  Promise.resolve(ok({ path: '/tmp/out.diffbrosnip' }))
)
const importSnippets = vi.fn<Window['api']['importSnippets']>(async () =>
  Promise.resolve(ok({ bundle: EMPTY_BUNDLE, signer: null }))
)
const trustedKeys = vi.fn<Window['api']['trustedKeys']>(async () => Promise.resolve(ok([])))

async function opening(pending: Pending, isImport = false): Promise<Mounted> {
  for (const stand of [exportSnippets, importSnippets, trustedKeys]) stand.mockClear()
  const mounted = mountComponent(
    SnippetPassphraseDialog,
    {},
    { api: { exportSnippets, importSnippets, trustedKeys } }
  )
  const store = useSnippetStore()
  store.pendingExport = pending
  store.isImportPending = isImport
  await mounted.settle()
  return mounted
}

async function submitWith(mounted: Mounted, passphrase: string): Promise<void> {
  const field = mounted.find('input[type="password"]', HTMLInputElement)
  field.value = passphrase
  field.dispatchEvent(new Event('input'))
  await mounted.settle()
  mounted.find('form').dispatchEvent(new Event('submit', { cancelable: true }))
  await mounted.settle()
}

const title = (mounted: Mounted): string => mounted.find('.dialog-header h3').textContent.trim()
const notice = (): string | null => useDiffStore().notice

describe('SnippetPassphraseDialog importing', () => {
  it('asks for the passphrase the file was made with', async () => {
    const mounted = await opening(null, true)
    expect(title(mounted)).toBe('Import snippets')
    expect(mounted.find('.dialog-note').textContent.trim()).toBe(
      'Enter the passphrase this file was exported with.'
    )
    expect(mounted.find('button[type="submit"]').textContent.trim()).toBe('Import')
  })

  it('imports under a short passphrase, says who signed, and closes', async () => {
    const mounted = await opening(null, true)
    await submitWith(mounted, 'short')
    expect(importSnippets).toHaveBeenCalledWith({ passphrase: 'short' })
    expect(notice()).toBe(
      'Snippets imported. Signed, but not by any of your trusted keys — treat these snippets as untrusted.'
    )
    expect(useSnippetStore().isImportPending).toBe(false)
  })

  it('says why an import was refused', async () => {
    importSnippets.mockResolvedValueOnce(err('unreadable'))
    const mounted = await opening(null, true)
    await submitWith(mounted, LONG_ENOUGH)
    expect(notice()).toBe('Import failed.')
  })

  it('says nothing when the file picker was closed', async () => {
    importSnippets.mockResolvedValueOnce(err('cancelled'))
    const mounted = await opening(null, true)
    await submitWith(mounted, LONG_ENOUGH)
    expect(notice()).toBeNull()
    expect(useSnippetStore().isImportPending).toBe(false)
  })
})

describe('SnippetPassphraseDialog exporting', () => {
  it('exports everything under a new passphrase and says where', async () => {
    const mounted = await opening({ all: true })
    expect(title(mounted)).toBe('Export all snippets')
    expect(mounted.find('button[type="submit"]').textContent.trim()).toBe('Export')
    await submitWith(mounted, LONG_ENOUGH)
    expect(exportSnippets).toHaveBeenCalledWith(
      expect.objectContaining({ passphrase: LONG_ENOUGH, defaultName: 'diffbro-snippets' })
    )
    expect(notice()).toBe('Exported to /tmp/out.diffbrosnip')
    expect(useSnippetStore().pendingExport).toBeNull()
  })

  it('refuses a passphrase too short to create a file with', async () => {
    const mounted = await opening({ all: true })
    await submitWith(mounted, 'short')
    expect(exportSnippets).not.toHaveBeenCalled()
    expect(notice()).toBe('Passphrase must be at least 8 characters.')
    expect(useSnippetStore().pendingExport).toEqual({ all: true })
  })

  it('exports one tag under its name, and says when it failed', async () => {
    exportSnippets.mockResolvedValueOnce(err('write-failed'))
    const mounted = await opening({ tag: 'work' })
    expect(title(mounted)).toBe('Export "work" tag')
    await submitWith(mounted, LONG_ENOUGH)
    expect(exportSnippets).toHaveBeenCalledWith(expect.objectContaining({ defaultName: 'work' }))
    expect(notice()).toBe('Export failed.')
  })

  it('calls the untagged snippets Default, and says nothing when the save was cancelled', async () => {
    exportSnippets.mockResolvedValueOnce(err('cancelled'))
    const mounted = await opening({})
    expect(title(mounted)).toBe('Export "Default" tag')
    await submitWith(mounted, LONG_ENOUGH)
    expect(exportSnippets).toHaveBeenCalledWith(expect.objectContaining({ defaultName: 'default' }))
    expect(notice()).toBeNull()
  })

  it('exports the untagged snippets when nothing names what to export', async () => {
    const mounted = await opening(null)
    expect(title(mounted)).toBe('Export "Default" tag')
    await submitWith(mounted, LONG_ENOUGH)
    expect(exportSnippets).toHaveBeenCalledWith(expect.objectContaining({ defaultName: 'default' }))
  })
})

describe('SnippetPassphraseDialog guarding', () => {
  it('submits nothing without a passphrase', async () => {
    const mounted = await opening({ all: true })
    expect(mounted.find('button[type="submit"]', HTMLButtonElement).disabled).toBe(true)
    await submitWith(mounted, '')
    expect(exportSnippets).not.toHaveBeenCalled()
  })

  it('exports once however often it is submitted while busy', async () => {
    const mounted = await opening({ all: true })
    const field = mounted.find('input[type="password"]', HTMLInputElement)
    field.value = LONG_ENOUGH
    field.dispatchEvent(new Event('input'))
    await mounted.settle()
    const form = mounted.find('form')
    form.dispatchEvent(new Event('submit', { cancelable: true }))
    form.dispatchEvent(new Event('submit', { cancelable: true }))
    await mounted.settle()
    expect(exportSnippets).toHaveBeenCalledTimes(1)
  })

  it('closes on cancel, forgetting what was typed', async () => {
    const mounted = await opening({ all: true })
    const field = mounted.find('input[type="password"]', HTMLInputElement)
    field.value = LONG_ENOUGH
    field.dispatchEvent(new Event('input'))
    mounted.find('.btn-ghost').click()
    await mounted.settle()
    expect(useSnippetStore().pendingExport).toBeNull()
    expect(field.value).toBe('')
  })
})
