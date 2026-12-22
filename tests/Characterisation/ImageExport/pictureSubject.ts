// The one file that knows where the pictures a window asks for are
// taken: of a saved comparison, of what is on screen, or of a snippet on
// a stage. The suite beside it is frozen through the conversion; only
// these bindings move.
//
// Main's camera, the saved comparisons and the snippets are a script; the
// comparison on screen is the app's own store.
import { createPinia, setActivePinia } from 'pinia'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { photographedComparison } from '../../../src/App/RendererProcess/ImageExport/photographedComparison'
import type { ImageClient } from '../../../src/Modules/ImageExport/Contract/ImageClient'
import { createImageExportStore } from '../../../src/Modules/ImageExport/Renderer/createImageExportStore'
import type { ImageExportPorts } from '../../../src/Modules/ImageExport/Renderer/ImageExportPorts'
import { err } from '../../../src/Shared/Kernel/err'
import { ok } from '../../../src/Shared/Kernel/ok'
import { type Rect, currentScroller } from './shotSubject'

interface Shown {
  readonly previewUrl: string
  readonly width: number
  readonly height: number
}

interface Refused {
  readonly refusal: string
}

// Main's camera, scripted, and what was asked of it.
interface Camera {
  // What one shot answers; an error is the channel itself failing.
  capture: Shown | Refused | Error
  // The strip main refuses, counted from zero, if any.
  refusedSlice: number | null
  stitch: Shown | Refused
  copyRefusal: string | null
  save: { path: string } | 'cancelled' | Refused
  readonly captured: Rect[]
  readonly slices: { rect: Rect; isFirst: boolean; scrolledTo: number }[]
  // The still frame laid over the window and taken away, with where the view stood.
  readonly still: { held: 'freeze' | 'thaw'; scrolledTo: number }[]
  readonly savedAs: unknown[]
  stitches: number
  copies: number
  forgets: number
  // Run as each shot or strip is taken, to see the app at that moment.
  onShot: (() => void) | null
  // Run as the still frame is laid and as it is taken away.
  onStill: ((held: 'freeze' | 'thaw') => void) | null
}

interface Picture extends Shown {
  readonly id: string | null
  readonly name: string
  readonly subject: 'diff' | 'snippet' | 'diagram'
  readonly isTruncated?: boolean
  readonly hiddenColumns?: number
}

interface SnippetStage {
  readonly name: string
  readonly language: string
  readonly code: string
  readonly isReady: boolean
  readonly hasFailed: boolean
}

interface Box {
  left?: number
  top: number
  width?: number
  height: number
}

interface SnippetSeed {
  name: string
  // Null for a snippet whose text can no longer be read.
  content: string | null
  language: string
  isSecret?: boolean
}

export interface Studio {
  readonly camera: Camera
  readonly comparison: ReturnType<typeof useDiffStore>
  // ── what the store says ──
  picture: () => Picture | null
  snippetStage: () => SnippetStage | null
  // The preview is open and waits for its picture.
  isPending: () => boolean
  isCapturing: () => boolean
  isCapturingTail: () => boolean
  canExport: () => boolean
  // Whether the last copy reached the clipboard.
  isCopied: () => boolean
  // The last thing the person was told.
  notice: () => string | null
  // ── what a window asks of it ──
  exportSaved: (id: string) => Promise<void>
  exportSnippet: (id: string) => Promise<void>
  exportCurrent: () => Promise<void>
  markStagePainted: () => void
  markStageFailed: () => void
  copy: () => Promise<void>
  save: () => Promise<void>
  close: () => void
  // ── the world around it ──
  // Puts the comparison's column on the page, with a scrolling pane in it
  // where one is given.
  stageColumn: (column?: Box, pane?: Box) => HTMLElement
  keepDiff: (name: string, payload: object) => string
  // A saved comparison past its expiry, as its row already says.
  expireDiff: (id: string) => void
  // A saved comparison that looks kept and will not open.
  breakDiff: (id: string) => void
  addSnippet: (seed: SnippetSeed) => string
  // How many times a snippet's text was read out of the library.
  snippetReads: () => number
  setMaxHeight: (pixels: number) => void
  // Frames painted so far; the hook runs as each is asked for.
  frames: () => number
  onFrame: ((frame: number) => void) | null
}

const SHOWN: Shown = { previewUrl: 'data:image/png;base64,SHOT', width: 1800, height: 1280 }

const newCamera = (): Camera => ({
  capture: SHOWN,
  refusedSlice: null,
  stitch: SHOWN,
  copyRefusal: null,
  save: { path: '/tmp/out.png' },
  captured: [],
  slices: [],
  still: [],
  savedAs: [],
  stitches: 0,
  copies: 0,
  forgets: 0,
  onShot: null,
  onStill: null
})

const shownAnswer = (answer: Shown | Refused): Awaited<ReturnType<ImageClient['stitchImage']>> =>
  'refusal' in answer ? err(answer.refusal as 'empty') : ok(answer)

function savedAnswer(answer: Camera['save']): Awaited<ReturnType<ImageClient['saveImage']>> {
  if (answer === 'cancelled') return err('cancelled')
  return 'refusal' in answer ? err(answer.refusal as 'nothing-captured') : ok(answer)
}

// Main's camera as the module's renderer calls it.
function clientOf(camera: Camera): ImageClient {
  return {
    captureImage: async ({ rect }): ReturnType<ImageClient['captureImage']> => {
      camera.captured.push(rect as Rect)
      camera.onShot?.()
      if (camera.capture instanceof Error) throw camera.capture
      return Promise.resolve(shownAnswer(camera.capture))
    },
    appendImageSlice: async ({ rect, isFirst }): ReturnType<ImageClient['appendImageSlice']> => {
      const scrolledTo = currentScroller()?.scrollTop() ?? 0
      camera.slices.push({ rect: rect as Rect, isFirst: isFirst === true, scrolledTo })
      camera.onShot?.()
      const isRefused = camera.refusedSlice === camera.slices.length - 1
      return Promise.resolve(isRefused ? err('bad-rect') : ok(null))
    },
    stitchImage: async (): ReturnType<ImageClient['stitchImage']> => {
      Object.assign(camera, { stitches: camera.stitches + 1 })
      return Promise.resolve(shownAnswer(camera.stitch))
    },
    copyImage: async (): ReturnType<ImageClient['copyImage']> => {
      Object.assign(camera, { copies: camera.copies + 1 })
      return Promise.resolve(camera.copyRefusal === null ? ok(null) : err('nothing-captured'))
    },
    saveImage: async ({ name }): ReturnType<ImageClient['saveImage']> => {
      camera.savedAs.push(name)
      return Promise.resolve(savedAnswer(camera.save))
    },
    forgetImage: async (): ReturnType<ImageClient['forgetImage']> => {
      Object.assign(camera, { forgets: camera.forgets + 1 })
      return Promise.resolve(ok(null))
    },
    freezeView: async (): ReturnType<ImageClient['freezeView']> => {
      camera.still.push({ held: 'freeze', scrolledTo: currentScroller()?.scrollTop() ?? 0 })
      camera.onStill?.('freeze')
      return Promise.resolve(ok(null))
    },
    thawView: async (): ReturnType<ImageClient['thawView']> => {
      camera.still.push({ held: 'thaw', scrolledTo: currentScroller()?.scrollTop() ?? 0 })
      camera.onStill?.('thaw')
      return Promise.resolve(ok(null))
    }
  }
}

function boxElement(box: Box, className: string): HTMLElement {
  const element = document.createElement('div')
  element.className = className
  Object.assign(element, { ['getBoundingClientRect']: (): Box => box })
  return element
}

const COLUMN: Box = { left: 260, top: 88, width: 900, height: 640 }

type Seeds = Pick<Studio, 'keepDiff' | 'expireDiff' | 'breakDiff' | 'addSnippet' | 'snippetReads'>

// The library and the vault, scripted: what they hold is put in by hand.
function seedsOver(): Seeds & Pick<ImageExportPorts, 'savedDiffs' | 'snippets'> {
  const diffs = new Map<string, { name: string; payload: object | null; isExpired: boolean }>()
  const kept = new Map<string, SnippetSeed>()
  let reads = 0
  return {
    savedDiffs: {
      nameOf: (id) => diffs.get(id)?.name ?? null,
      isExpired: (id) => diffs.get(id)?.isExpired === true,
      load: async (id) => Promise.resolve(diffs.get(id)?.payload ?? null)
    },
    snippets: {
      entryOf: (id): ReturnType<ImageExportPorts['snippets']['entryOf']> => {
        const seed = kept.get(id)
        return seed
          ? { name: seed.name, language: seed.language, isSecret: seed.isSecret === true }
          : null
      },
      load: async (id): Promise<string | null> => {
        reads += 1
        return Promise.resolve(kept.get(id)?.content ?? null)
      }
    },
    keepDiff: (name, payload): string => {
      const id = `diff-${(diffs.size + 1).toString()}`
      diffs.set(id, { name, payload, isExpired: false })
      return id
    },
    expireDiff: (id): void => {
      const held = diffs.get(id)
      if (held) diffs.set(id, { ...held, payload: null, isExpired: true })
    },
    breakDiff: (id): void => {
      const held = diffs.get(id)
      if (held) diffs.set(id, { ...held, payload: null })
    },
    addSnippet: (seed): string => {
      const id = `snippet-${(kept.size + 1).toString()}`
      kept.set(id, seed)
      return id
    },
    snippetReads: () => reads
  }
}

// A window with nothing on screen and no picture taken.
export function openStudio(): Studio {
  setActivePinia(createPinia())
  localStorage.clear()
  document.body.replaceChildren()
  const camera = newCamera()
  const comparison = useDiffStore()
  const held = { frames: 0, maxHeight: Infinity }
  const { savedDiffs, snippets, ...seeds } = seedsOver()
  const frameSource = {
    requestAnimationFrame: (step: () => void): unknown => {
      held.frames += 1
      studio.onFrame?.(held.frames)
      return setTimeout(step, 0)
    }
  }
  const store = createImageExportStore({
    comparison: () => photographedComparison(comparison),
    savedDiffs,
    snippets,
    settings: { isShutterOn: () => false, maxHeight: () => held.maxHeight },
    camera: clientOf(camera),
    page: () => document,
    frames: () => frameSource,
    notify: (text): void => {
      comparison.showNotice(text)
    }
  })()
  const studio: Studio = {
    camera,
    comparison,
    picture: () => store.picture as Picture | null,
    snippetStage: () => store.snippetStage,
    isPending: () => store.isPending,
    isCapturing: () => store.isCapturing,
    isCapturingTail: () => store.isCapturingTail,
    canExport: () => store.canExport(),
    isCopied: () => store.isCopied,
    notice: () => comparison.notice,
    exportSaved: async (id) => store.exportSaved(id),
    exportSnippet: async (id) => store.exportSnippet(id),
    exportCurrent: async () => store.exportCurrent(),
    markStagePainted: (): void => {
      store.markStagePainted()
    },
    markStageFailed: (): void => {
      store.markStageFailed()
    },
    copy: async () => store.copy(),
    save: async () => store.save(),
    close: (): void => {
      store.close()
    },
    stageColumn: (column = COLUMN, pane) => {
      const element = boxElement(column, 'content')
      if (pane) element.append(boxElement(pane, 'diff-container'))
      document.body.append(element)
      return element
    },
    ...seeds,
    setMaxHeight: (pixels): void => {
      held.maxHeight = pixels
    },
    frames: () => held.frames,
    onFrame: null
  }
  return studio
}
