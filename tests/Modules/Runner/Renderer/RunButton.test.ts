import { describe, expect, it } from 'vitest'
import RunButton from '../../../../src/Modules/Runner/Renderer/RunButton.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { type Harness, STATUS, runnerHarness } from './runnerHarness'
import { type Tab, type TabOptions, snippetTab } from './snippetRunHarness'

type Shown = Harness & Tab & Mounted<PropsOf<typeof RunButton>>

function mountButton(options: TabOptions = {}): Shown {
  const harness = runnerHarness()
  harness.store.status = STATUS
  const tab = snippetTab(harness.store, options)
  const mounted = mountComponent(
    RunButton,
    { snippetRun: tab.snippetRun },
    { pinia: harness.pinia }
  )
  return { ...harness, ...tab, ...mounted }
}

describe('RunButton', () => {
  it('runs the snippet while its language is on', async () => {
    const { find, asked, settle } = mountButton()
    expect(find('button').getAttribute('aria-label')).toBe('Run')
    find('button').click()
    await settle()
    expect(asked).toEqual([['startRun', 'python', 'print(1)\nprint(2)', 'snippet-1']])
  })

  it('turns into Stop while the run goes on', async () => {
    const { find, asked, settle } = mountButton()
    find('button').click()
    await settle()
    expect(find('button').getAttribute('aria-label')).toBe('Stop')
    find('button').click()
    expect(asked.at(-1)).toEqual(['stopRun', 'run-1'])
  })

  // #217: editing the script mid-run so it no longer reads as an enabled language hid Stop.
  it('keeps Stop while a run goes on, even once the text no longer reads as a language that runs', async () => {
    const { find, asked, draft, settle } = mountButton()
    find('button').click()
    await settle()
    draft.language.value = 'php'
    await settle()
    expect(find('button').getAttribute('aria-label')).toBe('Stop')
    find('button').click()
    expect(asked.at(-1)).toEqual(['stopRun', 'run-1'])
  })

  it('cannot run a secret snippet, and says why', async () => {
    const { find, draft, settle } = mountButton()
    draft.secret.value = true
    await settle()
    expect(find('button', HTMLButtonElement).disabled).toBe(true)
    expect(find('button').dataset['tip']).toBe("Secret snippets can't run")
  })

  it('cannot run a snippet with nothing in it', () => {
    const { find } = mountButton({ content: '  \n' })
    expect(find('button', HTMLButtonElement).disabled).toBe(true)
  })

  it('is not there while the language is off', () => {
    const { root } = mountButton({ language: 'php' })
    expect(root.querySelector('button')).toBeNull()
  })
})
