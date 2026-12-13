import { createPinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import { type App, type VNode, createApp, h, nextTick } from 'vue'
import type { RunnerClient } from '../../../../src/Modules/Runner/Contract/RunnerClient'
import type { Language } from '../../../../src/Modules/Runner/Domain/Language/Language'
import type { RunnerStatus } from '../../../../src/Modules/Runner/Domain/Program/RunnerStatus'
import { createRunnerStore } from '../../../../src/Modules/Runner/Renderer/createRunnerStore'
import LanguageRow from '../../../../src/Modules/Runner/Renderer/LanguageRow.vue'
import { i18n } from '../../../../src/Shared/Ui/Locale/i18n'

const OFF = { isEnabled: false, path: null, version: null, stopAfterMinutes: 2, candidates: [] }
const PYTHON = {
  isEnabled: true,
  path: '/usr/bin/python3',
  version: '3.11.2',
  stopAfterMinutes: 2,
  candidates: [
    { path: '/opt/homebrew/bin/python3', version: '3.13.0' },
    { path: '/usr/bin/python3', version: '3.11.2' }
  ]
}

type Changed = Extract<Awaited<ReturnType<RunnerClient['enableLanguage']>>, { ok: true }>

let app: App | null = null
let root: HTMLElement = document.createElement('div')
let asked: unknown[][] = []

async function mountRow(language: Language, changes: Partial<RunnerStatus> = {}): Promise<void> {
  const status: RunnerStatus = { python: PYTHON, php: OFF, curl: OFF, ...changes }
  asked = []
  const answering =
    (name: string) =>
    (request: object): Promise<Changed> => {
      const given: unknown[] = Object.values(request)
      asked.push([name, ...given])
      return Promise.resolve({ ok: true, value: { kind: 'changed', status } })
    }
  const client: RunnerClient = {
    runnerStatus: () => Promise.resolve({ ok: true, value: status }),
    enableLanguage: answering('enableLanguage'),
    browseProgram: answering('browseProgram'),
    chooseProgram: answering('chooseProgram'),
    useProgramPath: answering('useProgramPath'),
    findPrograms: answering('findPrograms'),
    disableLanguage: answering('disableLanguage'),
    setStopAfter: answering('setStopAfter'),
    startRun: () => Promise.resolve({ ok: true, value: { kind: 'canceled' } }),
    stopRun: () => Promise.resolve({ ok: true, value: null })
  }
  const pinia = createPinia()
  const store = createRunnerStore({
    client,
    reports: { onOutput: (): void => undefined, onExit: (): void => undefined }
  })(pinia)
  store.status = status
  app = createApp({ render: (): VNode => h(LanguageRow, { store, language }) })
  app.use(pinia).use(i18n)
  root = document.createElement('div')
  document.body.append(root)
  app.mount(root)
  await nextTick()
}

const field = (): HTMLInputElement =>
  root.querySelector('input.lang-path') ?? document.createElement('input')
const minutes = (): HTMLInputElement =>
  root.querySelector('input.lang-minutes') ?? document.createElement('input')
const chevron = (): HTMLElement | null => root.querySelector('.lang-chevron')
const menuRows = (): HTMLElement[] => [
  ...root.querySelectorAll<HTMLElement>('[role="menu"] .popover-row')
]
const button = (name: string): HTMLButtonElement | undefined =>
  [...root.querySelectorAll('button')].find((found) => found.textContent.trim() === name)

async function openMenu(): Promise<void> {
  chevron()?.click()
  await nextTick()
}

afterEach(() => {
  app?.unmount()
  root.remove()
})

describe('LanguageRow', () => {
  it('shows the program in use in a field, with its version', async () => {
    await mountRow('python')
    expect(field().value).toBe('/usr/bin/python3')
    expect(root.querySelector('.lang-version')?.textContent).toBe('3.11.2')
    expect(button('Browse…')).toBeDefined()
  })

  it('sends a typed path to main on Enter, and nothing while it holds the program in use', async () => {
    await mountRow('python')
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(asked).toEqual([])
    field().value = '/usr/local/bin/python3'
    field().dispatchEvent(new Event('input'))
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(asked).toEqual([['useProgramPath', 'python', '/usr/local/bin/python3']])
  })

  it('lists what was found under the chevron, the one in use marked, then Find again', async () => {
    await mountRow('python')
    await openMenu()
    expect(menuRows().map((row) => row.textContent.trim())).toEqual([
      '3.13.0/opt/homebrew/bin/python3',
      '3.11.2/usr/bin/python3',
      'Find again'
    ])
    expect(menuRows().map((row) => row.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
      null
    ])
  })

  it('picks a found program by its row', async () => {
    await mountRow('python')
    await openMenu()
    menuRows()[0]?.click()
    expect(asked).toEqual([['chooseProgram', 'python', 0]])
  })

  it('offers Find again only while the language is on', async () => {
    await mountRow('python', { python: { ...PYTHON, isEnabled: false } })
    await openMenu()
    expect(menuRows().map((row) => row.textContent.trim())).not.toContain('Find again')
  })

  it('greys the row while off, says when a program will be found, and keeps a remembered one', async () => {
    await mountRow('php')
    expect(root.querySelector('.lang-row')?.classList).toContain('is-off')
    expect(field().value).toBe('')
    expect(field().placeholder).toBe('Found when you turn it on')
    expect(field().disabled).toBe(false)
    expect(chevron()).toBeNull()
    app?.unmount()
    await mountRow('php', { php: { ...OFF, path: '/bin/php', version: '8.3.6' } })
    expect(field().value).toBe('/bin/php')
  })

  it('opens the file picker main shows from Browse', async () => {
    await mountRow('php')
    button('Browse…')?.click()
    expect(asked).toEqual([['browseProgram', 'php']])
  })

  it('shows the minutes main holds, sends whole minutes, and puts back anything else', async () => {
    await mountRow('python', { python: { ...PYTHON, stopAfterMinutes: 5 } })
    expect(minutes().value).toBe('5')
    expect(minutes().closest('label')?.textContent).toMatch(/Stop after\s*min/)
    minutes().value = '-3'
    minutes().dispatchEvent(new Event('change'))
    expect(asked).toEqual([])
    expect(minutes().value).toBe('5')
    minutes().value = '0'
    minutes().dispatchEvent(new Event('change'))
    expect(asked).toEqual([['setStopAfter', 'python', 0]])
  })
})
