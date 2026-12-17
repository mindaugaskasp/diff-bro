import { describe, expect, it, vi } from 'vitest'
import SnippetsMoreMenu from '../../../../src/App/RendererProcess/Snippets/SnippetsMoreMenu.vue'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Mounted = ReturnType<typeof mountComponent>

const openFile = vi.fn(async () => Promise.resolve(null))
const storeReveal = vi.fn(async () => Promise.resolve({}))

async function picking(label: string): Promise<Mounted> {
  openFile.mockClear()
  storeReveal.mockClear()
  const mounted = mountComponent(SnippetsMoreMenu, {}, { api: { openFile, storeReveal } })
  mounted.find('button[aria-label="Snippet library actions"]').click()
  await mounted.settle()
  const choice = mounted
    .findAll('.ctx-item')
    .find((row) => row.querySelector('.ctx-label')?.textContent === label)
  choice?.click()
  await mounted.settle()
  return mounted
}

describe('SnippetsMoreMenu', () => {
  it('offers opening a file, both directions of a snippet file, and the folder', async () => {
    const mounted = mountComponent(SnippetsMoreMenu, {})
    mounted.find('button[aria-label="Snippet library actions"]').click()
    await mounted.settle()
    expect(mounted.findAll('.ctx-label').map((label) => label.textContent)).toEqual([
      'Open a text file as a snippet',
      'Export all snippets to a passphrase-protected file',
      'Import snippets from a file',
      'Show in folder'
    ])
    expect(mounted.find('.ctx-keys').textContent).toBe('Ctrl+O')
  })

  it('opens a file as a snippet through the picker', async () => {
    const mounted = await picking('Open a text file as a snippet')
    expect(openFile).toHaveBeenCalledWith('snippet')
    expect(mounted.findAll('.ctx')).toEqual([])
  })

  it('asks for a passphrase to export every snippet', async () => {
    await picking('Export all snippets to a passphrase-protected file')
    expect(useSnippetStore().pendingExport).toEqual({ all: true })
    expect(openFile).not.toHaveBeenCalled()
  })

  it('asks for a passphrase to import a snippet file', async () => {
    await picking('Import snippets from a file')
    expect(useSnippetStore().isImportPending).toBe(true)
    expect(useSnippetStore().pendingExport).toBeNull()
    expect(storeReveal).not.toHaveBeenCalled()
  })

  it('shows the snippet file in its folder, by store name', async () => {
    await picking('Show in folder')
    expect(storeReveal).toHaveBeenCalledWith('snippets')
    expect(useSnippetStore().isImportPending).toBe(false)
  })
})
