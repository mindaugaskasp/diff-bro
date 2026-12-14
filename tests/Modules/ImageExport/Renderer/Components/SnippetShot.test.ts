import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { cameraScroller } from '../../../../../src/Modules/ImageExport/Renderer/cameraScroller'
import SnippetShot from '../../../../../src/Modules/ImageExport/Renderer/Components/SnippetShot.vue'
import type { SnippetStage } from '../../../../../src/Modules/ImageExport/Renderer/ImageExportStore'
import type { Tokenizer } from '../../../../../src/Modules/ImageExport/Renderer/Tokenizer'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type Studio, openStudio } from './imageExportStudio'

const PLAIN: Tokenizer = { warm: (): void => undefined, tokenize: () => null }

interface Drawing {
  readonly code: string
  readonly onRendered: () => void
  readonly onError: () => void
}

const isDrawing = (scope: object): scope is Drawing =>
  typeof Reflect.get(scope, 'code') === 'string' &&
  typeof Reflect.get(scope, 'onRendered') === 'function' &&
  typeof Reflect.get(scope, 'onError') === 'function'

let drawings: Drawing[] = []

const diagramSlot = (scope: Readonly<Record<string, unknown>>): ReturnType<typeof h> => {
  if (isDrawing(scope)) drawings.push(scope)
  return h('figure', { class: 'drawn' }, String(scope['code']))
}

function stageOn(studio: Studio, language: string, code: string): SnippetStage {
  const stage = { name: 'Flow', language, code, isReady: false, hasFailed: false }
  studio.store.$patch({ snippetStage: stage })
  return stage
}

afterEach(() => {
  drawings = []
  cameraScroller.register(null)
})

describe('SnippetShot', () => {
  it('stages a snippet as code, named with its language, and marks it painted', () => {
    const studio = openStudio()
    const stage = stageOn(studio, 'plaintext', 'SELECT 1')
    const shot = mountComponent(SnippetShot, { store: studio.store, stage, tokenizer: PLAIN })
    expect(shot.find('.shot-name').textContent).toBe('Flow')
    expect(shot.find('.shot-lang').textContent).toBe('plaintext')
    expect(shot.find('.shot-body .syn-line').textContent).toBe('SELECT 1')
    expect(studio.store.snippetStage?.isReady).toBe(true)
  })

  it('names plain text without a language', () => {
    const studio = openStudio()
    const stage = stageOn(studio, '', 'notes')
    const shot = mountComponent(SnippetShot, { store: studio.store, stage, tokenizer: PLAIN })
    expect(shot.root.querySelector('.shot-lang')).toBeNull()
  })

  it('hands a diagram to the slot, which reports it drawn or failed', () => {
    const studio = openStudio()
    const stage = stageOn(studio, 'mermaid', 'graph TD; A-->B')
    const shot = mountComponent(
      SnippetShot,
      { store: studio.store, stage, tokenizer: PLAIN },
      { slots: { diagram: diagramSlot } }
    )
    expect(shot.find('.shot-figure figure.drawn').textContent).toBe('graph TD; A-->B')
    expect(studio.store.snippetStage?.isReady).toBe(false)
    drawings[0]?.onRendered()
    drawings[0]?.onError()
    expect(studio.store.snippetStage).toMatchObject({ isReady: true, hasFailed: true })
  })

  it('offers its body to the camera while mounted, and hands back what was there', () => {
    const studio = openStudio()
    const stage = stageOn(studio, 'plaintext', 'SELECT 1')
    const shot = mountComponent(SnippetShot, { store: studio.store, stage, tokenizer: PLAIN })
    expect(cameraScroller.current()?.viewportElement()).toBe(shot.find('.shot-body'))
    shot.unmount()
    expect(cameraScroller.current()).toBeNull()
  })
})
