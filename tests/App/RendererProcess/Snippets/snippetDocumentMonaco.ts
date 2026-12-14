import { monacoModule } from '../../../Characterisation/Editor/fakeMonaco'

type Hover = (event: { target: { position: { lineNumber: number } } }) => void

const isRecord = (given: unknown): given is Record<string, unknown> =>
  typeof given === 'object' && given !== null

// The pointer over the code editor's line numbers, as the run gutter hears it.
export const gutter: { hovers: Hover[] } = { hovers: [] }

export function hoverLine(lineNumber: number): void {
  for (const hover of gutter.hovers) hover({ target: { position: { lineNumber } } })
}

const quiet = (): { dispose: () => void } => ({ dispose: (): void => undefined })

// What the run gutter asks of the code editor, beyond what the shared fake keeps.
const gutterApi = {
  onMouseMove: (hover: Hover): { dispose: () => void } => {
    gutter.hovers.push(hover)
    return quiet()
  },
  onMouseLeave: quiet,
  onDidScrollChange: quiet,
  ['getDomNode']: (): null => null,
  ['getLayoutInfo']: (): { lineNumbersLeft: number; lineNumbersWidth: number } => ({
    lineNumbersLeft: 0,
    lineNumbersWidth: 20
  }),
  ['getTopForLineNumber']: (line: number): number => line * 18,
  ['getScrollTop']: (): number => 0
}

// The shared fake Monaco, whose code editors also take the gutter's listeners.
export function documentMonaco(original: unknown): Record<string, unknown> {
  const faked = monacoModule(original)
  const fakedEditor = isRecord(faked['editor']) ? faked['editor'] : {}
  const create = fakedEditor['create']
  return {
    ...faked,
    editor: {
      ...fakedEditor,
      EditorOption: { lineHeight: 'lineHeight', fontInfo: 'fontInfo' },
      create: (...given: unknown[]): unknown =>
        Object.assign(
          typeof create === 'function' ? Reflect.apply(create, undefined, given) : {},
          gutterApi
        )
    }
  }
}

export function resetGutter(): void {
  gutter.hovers.length = 0
}
