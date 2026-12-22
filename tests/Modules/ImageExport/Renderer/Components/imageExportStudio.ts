import { createPinia } from 'pinia'
import type { ImageClient } from '../../../../../src/Modules/ImageExport/Contract/ImageClient'
import { createImageExportStore } from '../../../../../src/Modules/ImageExport/Renderer/createImageExportStore'
import type { ImageExportPorts } from '../../../../../src/Modules/ImageExport/Renderer/ImageExportPorts'
import type { ImageExportStore } from '../../../../../src/Modules/ImageExport/Renderer/ImageExportStore'
import { err } from '../../../../../src/Shared/Kernel/err'
import { ok } from '../../../../../src/Shared/Kernel/ok'

export interface Studio {
  readonly store: ImageExportStore
  readonly notices: string[]
  readonly savedAs: unknown[]
  readonly forgets: () => number
  readonly settleCopy: () => void
}

export interface CameraScript {
  readonly isCopyRefused?: boolean
  readonly saved?: { readonly path: string } | 'cancelled' | 'nothing-captured'
}

type Answer<TMethod extends keyof ImageClient> = ReturnType<ImageClient[TMethod]>

const NOTHING_ON_SCREEN: ImageExportPorts['comparison'] = () => ({
  isOnScreen: (): boolean => false,
  sideNames: (): [string, string] => ['', ''],
  revision: (): number => 0,
  isStreamed: (): boolean => false,
  showSaved: (): (() => void) => (): void => undefined
})

class ScriptedCamera {
  public readonly savedAs: unknown[] = []
  #forgets = 0
  readonly #pendingCopies: (() => void)[] = []
  readonly #script: CameraScript

  public constructor(script: CameraScript) {
    this.#script = script
  }

  public client(): ImageClient {
    return {
      captureImage: async (): Answer<'captureImage'> => Promise.resolve(err('no-window')),
      appendImageSlice: async (): Answer<'appendImageSlice'> => Promise.resolve(err('no-window')),
      stitchImage: async (): Answer<'stitchImage'> => Promise.resolve(err('empty')),
      freezeView: async (): Answer<'freezeView'> => Promise.resolve(ok(null)),
      thawView: async (): Answer<'thawView'> => Promise.resolve(ok(null)),
      copyImage: async (): Answer<'copyImage'> =>
        new Promise((resolve) => {
          this.#pendingCopies.push(() => {
            resolve(this.#script.isCopyRefused === true ? err('nothing-captured') : ok(null))
          })
        }),
      saveImage: async ({ name }): Answer<'saveImage'> => {
        this.savedAs.push(name)
        const answer = this.#script.saved ?? { path: '/pictures/shot.png' }
        return Promise.resolve(typeof answer === 'string' ? err(answer) : ok(answer))
      },
      forgetImage: async (): Answer<'forgetImage'> => {
        this.#forgets += 1
        return Promise.resolve(ok(null))
      }
    }
  }

  public forgetCount(): number {
    return this.#forgets
  }

  public settleCopies(): void {
    for (const resolve of this.#pendingCopies.splice(0)) resolve()
  }
}

// The module's own store over a scripted camera; nothing on screen and no snippets.
export function openStudio(script: CameraScript = {}): Studio {
  const notices: string[] = []
  const camera = new ScriptedCamera(script)
  const store = createImageExportStore({
    comparison: NOTHING_ON_SCREEN,
    savedDiffs: {
      nameOf: () => null,
      isExpired: () => false,
      load: async () => Promise.resolve(null)
    },
    snippets: { entryOf: () => null, load: async () => Promise.resolve(null) },
    settings: { isShutterOn: () => false, maxHeight: () => 4000 },
    camera: camera.client(),
    page: () => document,
    frames: () => ({ requestAnimationFrame: (step): unknown => setTimeout(step, 0) }),
    notify: (text): void => {
      notices.push(text)
    }
  })(createPinia())
  return {
    store,
    notices,
    savedAs: camera.savedAs,
    forgets: () => camera.forgetCount(),
    settleCopy: (): void => {
      camera.settleCopies()
    }
  }
}
