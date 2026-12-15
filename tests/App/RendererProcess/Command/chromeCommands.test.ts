import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCommands } from '../../../../src/App/RendererProcess/Command/useCommands'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})
afterEach(() => {
  document.body.replaceChildren()
})

function focusRunOutput(): void {
  const pane = document.createElement('section')
  pane.className = 'run-pane'
  const out = document.createElement('pre')
  out.tabIndex = 0
  pane.append(out)
  document.body.append(pane)
  out.focus()
}

describe('the zoom commands', () => {
  it('zoom the document while focus is anywhere but the output pane', () => {
    useCommands().run('zoom-in')
    expect(useUiStore().diffZoom).toBe(1.1)
    expect(useUiStore().outputZoom).toBe(1)
  })

  it('zoom only the output pane while focus is inside it', () => {
    focusRunOutput()
    const { run } = useCommands()
    run('zoom-in')
    run('zoom-in')
    expect(useUiStore().outputZoom).toBe(1.25)
    run('zoom-out')
    expect(useUiStore().outputZoom).toBe(1.1)
    run('zoom-reset')
    expect(useUiStore().outputZoom).toBe(1)
    expect(useUiStore().diffZoom).toBe(1)
  })
})
