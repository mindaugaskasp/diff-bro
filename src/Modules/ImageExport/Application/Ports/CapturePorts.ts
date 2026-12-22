import type { Bitmap } from '../../Domain/Bitmap'
import type { Rect } from '../../Domain/Rect'
import type { Size } from '../../Domain/Size'

// One photograph of an area of a page.
interface Shot {
  // Its raw rows at a scale, and itself as a PNG at that scale.
  readonly rows: (scaleFactor: number) => Uint8Array
  readonly png: (scaleFactor: number) => Uint8Array
}

// The page of a window, as a camera sees it.
export interface Page {
  readonly contentSize: () => Size
  // Device pixels to one of the page's own, on the display it is on.
  readonly scaleFactor: () => number
  // Null where the page gave nothing back.
  readonly shoot: (area: Rect) => Promise<Shot | null>
  readonly freeze: () => Promise<void>
  readonly thaw: () => void
}

// A finished picture, held in main.
export interface Picture {
  // What a window shows of it: itself at a scale, or a smaller copy.
  readonly previewUrl: (size: Size | null, scaleFactor: number) => string
  readonly png: (scaleFactor: number) => Uint8Array
  // Onto the OS clipboard, as an image.
  readonly copy: () => Promise<void>
}

export interface CapturePorts {
  // The page of the window that asks, or null where it has none.
  readonly pageOf: (caller: unknown) => Page | null
  readonly pictureOf: (bitmap: Bitmap, scaleFactor: number) => Picture
  // Where the person wants the picture, or null where they closed the
  // dialog. The name is a file's, without its extension.
  readonly saveTarget: (name: string, caller: unknown) => Promise<string | null>
  readonly keepBytes: (path: string, bytes: Uint8Array) => Promise<void>
}
