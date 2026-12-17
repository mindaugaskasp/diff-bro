import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import type { RunnerClient } from '../../../../src/Modules/Runner/Contract/RunnerClient'
import type { Language } from '../../../../src/Modules/Runner/Domain/Language/Language'
import type { RunnerStatus } from '../../../../src/Modules/Runner/Domain/Program/RunnerStatus'
import { createRunnerStore } from '../../../../src/Modules/Runner/Renderer/createRunnerStore'
import LanguageRow from '../../../../src/Modules/Runner/Renderer/LanguageRow.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { type Harness, OFF as NONE, STATUS, runnerHarness } from './runnerHarness'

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
  root = mountComponent(LanguageRow, { store, language }, { pinia }).root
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

  it('is its switch and name while off, even with a program remembered', async () => {
    await mountRow('php', { php: { ...OFF, path: '/bin/php', version: '8.3.6' } })
    expect(root.querySelector('.lang-row')?.classList).toContain('is-off')
    expect(root.querySelector('label')?.textContent.trim()).toBe('PHP')
    expect(
      root.querySelectorAll('.lang-field, .lang-browse, .lang-limit, input:not([type="checkbox"])')
    ).toHaveLength(0)
    expect(button('Browse…')).toBeUndefined()
  })

  it('opens the file picker main shows from Browse', async () => {
    await mountRow('python')
    button('Browse…')?.click()
    expect(asked).toEqual([['browseProgram', 'python']])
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

type ChoiceReply = Awaited<ReturnType<RunnerClient['enableLanguage']>>

function mountOver(harness: Harness, language: Language): Mounted<PropsOf<typeof LanguageRow>> {
  return mountComponent(LanguageRow, { store: harness.store, language }, { pinia: harness.pinia })
}

const answering = (reply: ChoiceReply) => (): Promise<ChoiceReply> => Promise.resolve(reply)

const boxOf = (row: Mounted<PropsOf<typeof LanguageRow>>): HTMLInputElement =>
  row.find('.lang-row input[type="checkbox"]', HTMLInputElement)

describe('LanguageRow, as main answers', () => {
  it('asks main to turn a language on, and unticks the box when main did not', async () => {
    const harness = runnerHarness()
    harness.store.status = STATUS
    const row = mountOver(harness, 'php')
    boxOf(row).click()
    await row.settle()
    expect(boxOf(row).checked).toBe(false)
    expect(harness.asked).toEqual([['enableLanguage', 'php']])
  })

  it('asks main to turn a language off', async () => {
    const harness = runnerHarness()
    harness.store.status = STATUS
    const row = mountOver(harness, 'python')
    boxOf(row).click()
    await row.settle()
    expect(harness.asked).toEqual([['disableLanguage', 'python']])
  })

  it('says why main turned a program down', async () => {
    const refused: ChoiceReply = { ok: false, error: 'not-that-language' }
    const harness = runnerHarness({ useProgramPath: answering(refused) })
    harness.store.status = STATUS
    const row = mountOver(harness, 'python')
    await harness.store.usePath('python', '/bin/sh')
    await row.settle()
    expect(row.find('.lang-message[role="alert"]').textContent.trim()).toBe(
      "That program isn't Python."
    )
  })

  it('says why main would not turn a language on, in the row that stays off', async () => {
    const refused: ChoiceReply = { ok: false, error: 'not-that-language' }
    const harness = runnerHarness({ enableLanguage: answering(refused) })
    harness.store.status = STATUS
    const row = mountOver(harness, 'php')
    boxOf(row).click()
    await row.settle()
    expect(row.find('.lang-row.is-off .lang-message[role="alert"]').textContent.trim()).toBe(
      "That program isn't PHP."
    )
  })

  it('says when the program picked before was gone and another was found', async () => {
    const changed: ChoiceReply = {
      ok: true,
      value: { kind: 'changed', status: STATUS, notice: 'redetected' }
    }
    const harness = runnerHarness({ enableLanguage: answering(changed) })
    harness.store.status = STATUS
    const row = mountOver(harness, 'python')
    await harness.store.enable('python')
    await row.settle()
    expect(row.find('.lang-message[role="status"]').textContent.trim()).toBe(
      'The program you had picked is gone, so Diff Bro found this one.'
    )
  })

  it('closes the found programs on Escape, and on a click beside them', async () => {
    const harness = runnerHarness()
    harness.store.status = STATUS
    const row = mountOver(harness, 'python')
    row.find('.lang-chevron').click()
    await row.settle()
    row.find('.lang-field').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await row.settle()
    expect(row.root.querySelector('[role="menu"]')).toBeNull()
    row.find('.lang-chevron').click()
    await row.settle()
    row.find('.popover-backdrop').dispatchEvent(new MouseEvent('pointerdown'))
    row.find('.popover-backdrop').click()
    await row.settle()
    expect(row.root.querySelector('[role="menu"]')).toBeNull()
  })

  it('is its switch and name before main has said what is enabled', () => {
    const row = mountOver(runnerHarness(), 'python')
    expect(boxOf(row).checked).toBe(false)
    expect(row.findAll('.lang-field, .lang-browse, .lang-limit')).toEqual([])
  })

  it('empties the field when main no longer holds a program', async () => {
    const harness = runnerHarness()
    harness.store.status = STATUS
    const row = mountOver(harness, 'python')
    harness.store.status = { ...STATUS, python: { ...NONE, isEnabled: true } }
    await row.settle()
    expect(row.find('input.lang-path', HTMLInputElement).value).toBe('')
  })
})
