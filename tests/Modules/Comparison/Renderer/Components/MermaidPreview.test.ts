import { describe, expect, it } from 'vitest'
import MermaidPreview from '../../../../../src/Modules/Comparison/Renderer/Components/MermaidPreview.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { diagramsFor } from './viewerDesk'

const buttonTipped = (preview: ReturnType<typeof mountComponent>, tip: string): HTMLElement =>
  preview.find(`button[data-tip="${tip}"]`)

describe('MermaidPreview', () => {
  it('expands to the full viewer on the ground picked, once there is a source', async () => {
    const preview = mountComponent(MermaidPreview, { desk: diagramsFor({}), code: 'graph TD' })
    preview
      .findAll('.seg-opt')
      .find((option) => option.textContent.trim() === 'Dark')
      ?.click()
    await preview.settle()
    buttonTipped(preview, 'Open the full, resizable diagram viewer').click()
    expect(preview.emissions('expand')).toEqual([['dark']])
  })

  it('offers nothing to expand for an empty source', () => {
    const preview = mountComponent(MermaidPreview, { desk: diagramsFor({}) })
    const expand = buttonTipped(preview, 'Open the full, resizable diagram viewer')
    expect(expand instanceof HTMLButtonElement && expand.disabled).toBe(true)
  })

  it('zooms in and out, and back to fit', async () => {
    const preview = mountComponent(MermaidPreview, { desk: diagramsFor({}), code: 'graph TD' })
    const percent = (): string => preview.find('.mmd-pct').textContent.trim()
    expect(percent()).toBe('100%')
    preview.find('button[aria-label="Zoom in"]').click()
    await preview.settle()
    expect(percent()).toBe('120%')
    preview.find('button[aria-label="Zoom out"]').click()
    preview.find('button[aria-label="Zoom out"]').click()
    await preview.settle()
    expect(percent()).toBe('83%')
    preview.find('.mmd-pct').click()
    await preview.settle()
    expect(percent()).toBe('100%')
  })

  it('wears the paper of a ground other than the app’s', async () => {
    const preview = mountComponent(MermaidPreview, { desk: diagramsFor({}), code: 'graph TD' })
    const body = preview.find('.mmd-preview-body')
    expect(body.hasAttribute('data-paper')).toBe(false)
    preview
      .findAll('.seg-opt')
      .find((option) => option.textContent.trim() === 'Dark')
      ?.click()
    await new Promise((resolve) => {
      setTimeout(resolve, 300)
    })
    await preview.settle()
    expect(body.dataset['paper']).toBe('dark')
  })

  it('is resized from its grip within its column, kept, and reset by a double click', async () => {
    const kept = new Map<string, unknown>()
    const preview = mountComponent(MermaidPreview, { desk: diagramsFor({ kept }), code: 'graph' })
    Object.defineProperty(preview.root, 'clientHeight', { configurable: true, value: 1000 })
    const body = preview.find('.mmd-preview-body')
    expect(body.style.height).toBe('180px')
    const grip = preview.find('.mmd-grip')
    grip.dispatchEvent(new MouseEvent('pointerdown', { clientY: 300 }))
    await preview.settle()
    expect(preview.find('.mmd-preview').classList.contains('resizing')).toBe(true)
    window.dispatchEvent(new MouseEvent('pointermove', { clientY: 250 }))
    window.dispatchEvent(new MouseEvent('pointerup'))
    await preview.settle()
    expect(body.style.height).toBe('230px')
    expect(kept.get('mermaidPreview')).toEqual({ height: 230 })
    grip.dispatchEvent(new MouseEvent('dblclick'))
    await preview.settle()
    expect(body.style.height).toBe('180px')
  })

  it('pans its drawing with the pointer and zooms on the wheel', async () => {
    const preview = mountComponent(MermaidPreview, { desk: diagramsFor({}), code: 'graph TD' })
    const body = preview.find('.mmd-preview-body')
    body.dispatchEvent(new MouseEvent('pointerdown', { clientX: 0, clientY: 0, button: 0 }))
    body.dispatchEvent(new MouseEvent('pointermove', { clientX: 30, clientY: 10 }))
    body.dispatchEvent(new MouseEvent('pointerup'))
    body.dispatchEvent(new MouseEvent('pointerleave'))
    body.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, ctrlKey: true }))
    await preview.settle()
    expect(preview.find('.transform').style.transform).toContain('translate(30px, 10px)')
  })

  it('drops the zoom tween only while a drag pans', async () => {
    const preview = mountComponent(MermaidPreview, { desk: diagramsFor({}), code: 'graph TD' })
    const body = preview.find('.mmd-preview-body')
    body.dispatchEvent(new MouseEvent('pointerdown', { clientX: 0, clientY: 0, button: 0 }))
    await preview.settle()
    expect(preview.find('.transform').classList.contains('panning')).toBe(true)
    body.dispatchEvent(new MouseEvent('pointerup'))
    await preview.settle()
    expect(preview.find('.transform').classList.contains('panning')).toBe(false)
  })
})
