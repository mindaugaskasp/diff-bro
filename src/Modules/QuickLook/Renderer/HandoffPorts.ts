export interface HandoffPorts {
  // The whole body of a kept snippet; the preview is cut short.
  readonly load: (id: string) => Promise<string | null>
  // Through main: the window's own clipboard is refused to it.
  readonly copyText: (text: string) => Promise<{ readonly ok: boolean }>
  readonly hide: () => void
}
