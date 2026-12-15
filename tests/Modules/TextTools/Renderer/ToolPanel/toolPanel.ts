import { afterEach } from 'vitest'
import { type Component, nextTick } from 'vue'
import { clearToolDrafts } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/clearToolDrafts'
import {
  type Mounted,
  type MountOptions,
  type PropsOf,
  mountComponent
} from '../../../../Shared/Ui/mountComponent'

export type Panel = Omit<Mounted<object>, 'setProps'>

export const clipboard = { copied: new Array<string>() }

afterEach(() => {
  clearToolDrafts()
  clipboard.copied.length = 0
})

export async function copyText(text: string): Promise<{ ok: boolean }> {
  clipboard.copied.push(text)
  return Promise.resolve({ ok: true })
}

// Mounts a panel or a part of one, answering what a test reads of it.
export function mountPart<TComponent extends Component>(
  part: TComponent,
  props: PropsOf<TComponent> & object,
  options: MountOptions = {}
): Panel {
  const { root, pinia, emissions, find, findAll, settle, unmount } = mountComponent(
    part,
    props,
    options
  )
  return { root, pinia, emissions, find, findAll, settle, unmount }
}

export async function typeInto(panel: Panel, selector: string, text: string): Promise<void> {
  const field = panel.find(selector)
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
    field.value = text
    field.dispatchEvent(new Event('input'))
  }
  await nextTick()
}

export async function toggle(box: HTMLElement): Promise<void> {
  box.click()
  await nextTick()
}

export function buttonNamed(panel: Panel, label: string): HTMLButtonElement {
  const found = panel
    .findAll('button')
    .find(
      (candidate) =>
        candidate.textContent.trim() === label || candidate.getAttribute('aria-label') === label
    )
  if (!(found instanceof HTMLButtonElement)) throw new Error(`no button named ${label}`)
  return found
}

export async function press(panel: Panel, label: string): Promise<void> {
  buttonNamed(panel, label).click()
  await panel.settle()
}

export const textOf = (element: Element | null | undefined): string =>
  element?.textContent.replaceAll(/\s+/g, ' ').trim() ?? ''

const TICK_PATH = 'M20 6 9 17l-5-5'

export const isTicked = (button: Element | null | undefined): boolean =>
  button?.querySelector('svg path')?.getAttribute('d') === TICK_PATH
