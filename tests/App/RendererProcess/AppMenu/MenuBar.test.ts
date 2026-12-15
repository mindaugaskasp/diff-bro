import { describe, expect, it } from 'vitest'
import MenuBar from '../../../../src/App/RendererProcess/AppMenu/MenuBar.vue'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

interface Asked {
  devTools: number
}

function mountBar(isPackaged: boolean): {
  asked: Asked
  mounted: ReturnType<typeof mountComponent>
} {
  const asked: Asked = { devTools: 0 }
  const mounted = mountComponent(
    MenuBar,
    {},
    {
      api: {
        appVersion: '1.2.3',
        isPackaged: () => Promise.resolve(isPackaged),
        toggleDevTools: () => {
          asked.devTools += 1
          return Promise.resolve()
        }
      }
    }
  )
  return { asked, mounted }
}

function topButton(label: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('.menubar > .menu > button')].find(
    (button) => button.textContent.trim() === label
  )
  if (!(found instanceof HTMLButtonElement)) throw new Error(`no menu named ${label}`)
  return found
}

function rowNamed(label: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('.dropdown button.item')].find(
    (button) => button.querySelector('span')?.textContent === label
  )
  if (!(found instanceof HTMLButtonElement)) throw new Error(`no row named ${label}`)
  return found
}

const openMenus = (): string[] =>
  [...document.body.querySelectorAll('.menubar > .menu > button[aria-expanded="true"]')].map(
    (button) => button.textContent.trim()
  )

function pressKey(key: string): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { key }))
}

describe('MenuBar', () => {
  it('opens a menu on click and closes it on a second click', async () => {
    const { mounted } = mountBar(true)
    topButton('Help').click()
    await mounted.settle()
    expect(openMenus()).toEqual(['Help'])
    expect(mounted.find('.dropdown').textContent).toContain('Diff Bro v1.2.3')
    topButton('Help').click()
    await mounted.settle()
    expect(openMenus()).toEqual([])
    expect(mounted.findAll('.menu-backdrop')).toEqual([])
  })

  it('follows the pointer to another menu only while one is open', async () => {
    const { mounted } = mountBar(true)
    topButton('View').dispatchEvent(new MouseEvent('mouseenter'))
    await mounted.settle()
    expect(openMenus()).toEqual([])
    topButton('Help').click()
    topButton('View').dispatchEvent(new MouseEvent('mouseenter'))
    await mounted.settle()
    expect(openMenus()).toEqual(['View'])
  })

  it('runs a picked entry through the command registry and closes', async () => {
    const { mounted } = mountBar(true)
    topButton('Help').click()
    await mounted.settle()
    rowNamed('Keyboard Shortcuts').click()
    await mounted.settle()
    expect(useUiStore().showShortcutsDialog).toBe(true)
    expect(openMenus()).toEqual([])
  })

  it('closes on Escape and stays open on any other key', async () => {
    const { mounted } = mountBar(true)
    topButton('Help').click()
    pressKey('Enter')
    await mounted.settle()
    expect(openMenus()).toEqual(['Help'])
    pressKey('Escape')
    await mounted.settle()
    expect(openMenus()).toEqual([])
  })

  it('closes when the backdrop is clicked or right-clicked', async () => {
    const { mounted } = mountBar(true)
    topButton('Help').click()
    await mounted.settle()
    mounted.find('.menu-backdrop').click()
    await mounted.settle()
    expect(openMenus()).toEqual([])
    topButton('Help').click()
    await mounted.settle()
    mounted
      .find('.menu-backdrop')
      .dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }))
    await mounted.settle()
    expect(openMenus()).toEqual([])
  })

  it('offers developer tools only to a build that is not packaged', async () => {
    const packaged = mountBar(true)
    await packaged.mounted.settle()
    topButton('View').click()
    await packaged.mounted.settle()
    expect(() => rowNamed('Toggle Developer Tools')).toThrow()
    packaged.mounted.unmount()
    const unpackaged = mountBar(false)
    await unpackaged.mounted.settle()
    topButton('View').click()
    await unpackaged.mounted.settle()
    rowNamed('Toggle Developer Tools').click()
    expect(unpackaged.asked.devTools).toBe(1)
  })
})
