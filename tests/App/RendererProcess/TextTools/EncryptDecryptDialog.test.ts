import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import EncryptDecryptDialog from '../../../../src/App/RendererProcess/TextTools/EncryptDecryptDialog.vue'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Mounted = ReturnType<typeof mountComponent>

interface Asked {
  readonly copied: string[]
  readonly encrypted: string[]
}

const PASSPHRASE = 'correct horse battery'

function mountDialog(encrypting: () => Promise<string>): { asked: Asked; mounted: Mounted } {
  const asked: Asked = { copied: [], encrypted: [] }
  const mounted = mountComponent(
    EncryptDecryptDialog,
    {},
    {
      api: {
        encryptText: (plaintext: string) => {
          asked.encrypted.push(plaintext)
          return encrypting()
        },
        decryptText: () => Promise.resolve({ ok: true, plaintext: 'opened' }),
        decryptTextRaw: ({ key, iv: vector }) =>
          Promise.resolve({ ok: true, plaintext: `raw with ${key} and ${vector}` }),
        copyText: (text: string) => {
          asked.copied.push(text)
          return Promise.resolve({ ok: true, value: null })
        },
        ['getPathForFile']: () => '/dropped/notes.txt',
        readFile: () => Promise.resolve({ name: 'notes.txt', content: 'from the file' })
      }
    }
  )
  return { asked, mounted }
}

async function fill(mounted: Mounted, selector: string, text: string): Promise<void> {
  const field = mounted.find(selector)
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) {
    throw new Error(`${selector} is no field`)
  }
  field.value = text
  field.dispatchEvent(new Event('input'))
  await mounted.settle()
}

function buttonNamed(name: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('button')].find(
    (button) => button.textContent.trim() === name
  )
  if (!found) throw new Error(`no button named ${name}`)
  return found
}

const inputText = (mounted: Mounted): string =>
  mounted.find('label > textarea:not([readonly])', HTMLTextAreaElement).value
const outputText = (mounted: Mounted): string =>
  mounted.find('textarea[readonly]', HTMLTextAreaElement).value

async function chooseRawKey(mounted: Mounted): Promise<void> {
  const select = mounted.find('select', HTMLSelectElement)
  select.value = 'rawkey'
  select.dispatchEvent(new Event('change'))
  await mounted.settle()
}

describe('EncryptDecryptDialog', () => {
  it('encrypts the input with the passphrase, busy until main answers', async () => {
    const answers: ((sealed: string) => void)[] = []
    const { asked, mounted } = mountDialog(
      () => new Promise<string>((resolve) => answers.push(resolve))
    )
    await fill(mounted, 'label > textarea', 'secret words')
    await fill(mounted, 'input[type="password"]', PASSPHRASE)
    await mounted.settle()
    buttonNamed('Encrypt →').click()
    await mounted.settle()
    expect(buttonNamed('Encrypt →').disabled).toBe(true)
    for (const answer of answers) answer('SEALED')
    await mounted.settle()
    expect(asked.encrypted).toEqual(['secret words'])
    expect(outputText(mounted)).toBe('SEALED')
    expect(buttonNamed('Encrypt →').disabled).toBe(false)
  })

  it('offers neither action on an empty input', async () => {
    const { mounted } = mountDialog(() => Promise.resolve(''))
    await fill(mounted, 'label > textarea', '')
    await mounted.settle()
    expect(buttonNamed('Encrypt →').disabled).toBe(true)
    expect(buttonNamed('Decrypt →').disabled).toBe(true)
  })

  it('decrypts, then takes the output back as the input', async () => {
    const { mounted } = mountDialog(() => Promise.resolve(''))
    await fill(mounted, 'label > textarea', 'BLOB')
    await fill(mounted, 'input[type="password"]', PASSPHRASE)
    buttonNamed('Decrypt →').click()
    await mounted.settle()
    expect(outputText(mounted)).toBe('opened')
    buttonNamed('Use output as input').click()
    await mounted.settle()
    expect(inputText(mounted)).toBe('opened')
    expect(outputText(mounted)).toBe('')
  })

  it('says why it cannot encrypt without a passphrase', async () => {
    const { mounted } = mountDialog(() => Promise.resolve(''))
    await fill(mounted, 'label > textarea', 'words')
    await fill(mounted, 'input[type="password"]', '')
    buttonNamed('Encrypt →').click()
    await mounted.settle()
    expect(mounted.find('p.error').textContent).toBe('Enter a passphrase first.')
  })

  it('asks for a raw key and IV, warns it is unauthenticated, and cannot encrypt', async () => {
    const { mounted } = mountDialog(() => Promise.resolve(''))
    await fill(mounted, 'label > textarea', 'BLOB')
    await chooseRawKey(mounted)
    expect(mounted.findAll('input[type="password"]')).toEqual([])
    expect(mounted.find('p.warn').textContent).toContain('unauthenticated')
    expect(() => buttonNamed('Encrypt →')).toThrow()
    buttonNamed('Decrypt →').click()
    await mounted.settle()
    expect(mounted.find('p.error').textContent).toBe('Enter the key and IV.')
  })

  it('decrypts with the raw key and IV typed in', async () => {
    const { mounted } = mountDialog(() => Promise.resolve(''))
    await fill(mounted, 'label > textarea', 'BLOB')
    await chooseRawKey(mounted)
    await fill(mounted, 'input[placeholder^="32 bytes"]', 'KEY')
    await fill(mounted, 'input[placeholder^="16 bytes"]', 'IV')
    buttonNamed('Decrypt →').click()
    await mounted.settle()
    expect(outputText(mounted)).toBe('raw with KEY and IV')
  })

  it('copies the output and says so', async () => {
    const { asked, mounted } = mountDialog(() => Promise.resolve('SEALED'))
    await fill(mounted, 'label > textarea', 'words')
    await fill(mounted, 'input[type="password"]', PASSPHRASE)
    buttonNamed('Encrypt →').click()
    await mounted.settle()
    buttonNamed('Copy output').click()
    await mounted.settle()
    expect(asked.copied).toEqual(['SEALED'])
    expect(useDiffStore().notice).toBe('Copied to clipboard.')
  })

  it('takes a dragged file over and loads the dropped one into the input', async () => {
    const { mounted } = mountDialog(() => Promise.resolve(''))
    const over = new Event('dragover', { bubbles: true, cancelable: true })
    mounted.find('label > textarea').dispatchEvent(over)
    expect(over.defaultPrevented).toBe(true)
    const drop = new Event('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(drop, 'dataTransfer', {
      value: { files: [new File(['x'], 'notes.txt')] }
    })
    mounted.find('label > textarea').dispatchEvent(drop)
    await mounted.settle()
    expect(inputText(mounted)).toBe('from the file')
  })

  it('closes from its Close button', async () => {
    const { mounted } = mountDialog(() => Promise.resolve(''))
    const shell = useUiStore()
    shell.showCryptDialog = true
    await mounted.settle()
    buttonNamed('Close').click()
    expect(shell.showCryptDialog).toBe(false)
  })

  it('draws its Close as a plain button, no primary beside it', async () => {
    const { mounted } = mountDialog(() => Promise.resolve(''))
    await mounted.settle()
    const actions = [...mounted.find('.dialog > .dialog-actions').querySelectorAll('button')]
    expect(actions.map((button) => button.className)).toEqual(['btn', 'btn', 'btn'])
  })

  it('opens at the shared tool size and remembers a dragged one', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const settings = useSettingsStore()
    settings.setDialogSize('tool', { width: 700, height: 500 })
    const mounted = mountComponent(EncryptDecryptDialog, {}, { pinia, api: {} })
    await mounted.settle()
    expect(mounted.find('.dialog').style.width).toBe('700px')
    mounted.find('.dlg-resize.e').dispatchEvent(new PointerEvent('pointerdown'))
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 250, clientY: 0 }))
    window.dispatchEvent(new PointerEvent('pointerup'))
    expect(settings.dialogSize('tool')).toEqual({ width: 500, height: 240 })
  })
})
