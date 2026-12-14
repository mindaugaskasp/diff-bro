import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import SaveDiffDialog from '../../../../src/App/RendererProcess/Vault/SaveDiffDialog.vue'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'

type Shown = Mounted<PropsOf<typeof SaveDiffDialog>>

const HOUR = 3_600_000

beforeEach(() => {
  localStorage.clear()
})

const sealing = {
  sealText: (): ReturnType<Window['api']['sealText']> =>
    Promise.resolve({ ok: true, value: { iv: 'iv', data: 'sealed' } })
}

async function mountDialog(): Promise<Shown> {
  const pinia = createPinia()
  setActivePinia(pinia)
  useTabsStore().init()
  const mounted = mountComponent(SaveDiffDialog, {}, { api: sealing, pinia })
  await mounted.settle()
  return mounted
}

function nameField(mounted: Shown): HTMLInputElement {
  return mounted.find('.dialog-form input[type="text"]', HTMLInputElement)
}

function secureBox(mounted: Shown): HTMLInputElement {
  return mounted.find('.toggle input[type="checkbox"]', HTMLInputElement)
}

async function submit(mounted: Shown): Promise<void> {
  mounted.find('button[type="submit"]').click()
  await mounted.settle()
}

describe('SaveDiffDialog', () => {
  it('offers the comparison a name, focused and selected, set to expire', async () => {
    const mounted = await mountDialog()
    const field = nameField(mounted)
    expect(field.value).toBe('? ↔ ?')
    expect(document.activeElement).toBe(field)
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, field.value.length])
    expect(secureBox(mounted).checked).toBe(true)
    expect(mounted.find('select', HTMLSelectElement).disabled).toBe(false)
    expect(mounted.find('.secure-note span:last-child').classList.contains('off')).toBe(true)
  })

  it('saves under the trimmed name, to expire after the hours picked', async () => {
    const mounted = await mountDialog()
    nameField(mounted).value = '  Release  '
    nameField(mounted).dispatchEvent(new Event('input'))
    const select = mounted.find('select', HTMLSelectElement)
    select.value = '1'
    select.dispatchEvent(new Event('change'))
    await submit(mounted)
    const [saved] = useVaultStore().entries
    expect(saved?.name).toBe('Release')
    expect((saved?.expiresAt ?? 0) - Date.now()).toBeLessThanOrEqual(HOUR)
    expect(useTabsStore().activeTab?.entryId).toBe(saved?.id)
    expect(useDiffStore().showSaveDialog).toBe(false)
  })

  it('keeps the diff until it is deleted once secure is switched off', async () => {
    const mounted = await mountDialog()
    secureBox(mounted).click()
    await mounted.settle()
    expect(mounted.find('select', HTMLSelectElement).disabled).toBe(true)
    expect(mounted.find('.secure-note span:first-child').classList.contains('off')).toBe(true)
    await submit(mounted)
    expect(useVaultStore().entries[0]?.expiresAt).toBeNull()
  })

  it('closes without saving on cancel', async () => {
    const mounted = await mountDialog()
    useDiffStore().showSaveDialog = true
    mounted.find('.dialog-actions .btn-ghost').click()
    expect(useDiffStore().showSaveDialog).toBe(false)
    expect(useVaultStore().entries).toEqual([])
  })
})
