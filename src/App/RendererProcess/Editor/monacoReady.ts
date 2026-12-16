let loading: Promise<unknown> | null = null

// Monaco is most of the renderer, so it is its own chunk: set up once, when
// the window has painted and is idle, or when an editor is first asked for.
export async function monacoReady(): Promise<void> {
  loading ??= import('./monacoSetup')
  await loading
}
