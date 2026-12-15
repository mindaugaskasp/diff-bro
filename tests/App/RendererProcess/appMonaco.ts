import { monacoModule } from '../../Characterisation/Editor/fakeMonaco'

type Made = (...given: unknown[]) => unknown
type Extend = (made: Record<string, unknown>) => object

const ignore = (): void => undefined
const subscription = (): { dispose: () => void } => ({ dispose: ignore })
const isRecord = (given: unknown): given is Record<string, unknown> =>
  typeof given === 'object' && given !== null

// What the merge panes and the diff's second pane ask of an editor beyond
// what the characterised fake answers.
const PANE_EXTRAS = {
  onDidScrollChange: subscription,
  onMouseMove: subscription,
  onMouseLeave: subscription,
  ['getTopForLineNumber']: (): number => 0,
  ['getLayoutInfo']: (): { height: number } => ({ height: 0 }),
  ['getScrollTop']: (): number => 0,
  setScrollTop: ignore,
  ['getScrollHeight']: (): number => 0,
  ['getDomNode']: (): null => null,
  onDidChangeCursorSelection: subscription,
  revealLineInCenter: ignore,
  setPosition: ignore
}

// What the merge asks of a pane's text beyond what the characterised model answers.
const MODEL_EXTRAS = {
  ['getEOL']: (): string => '\n',
  ['getLineCount']: (): number => 1,
  ['getLineMaxColumn']: (): number => 1,
  ['getValueInRange']: (): string => '',
  ['getDecorationRange']: (): null => null,
  deltaDecorations: (): string[] => []
}

function withModelExtras(made: Record<string, unknown>): Record<string, unknown> {
  const modelOf = made['getModel']
  const model: unknown = typeof modelOf === 'function' ? Reflect.apply(modelOf, made, []) : null
  if (isRecord(model)) Object.assign(model, MODEL_EXTRAS)
  return PANE_EXTRAS
}

function extendedMaker(namespace: Record<string, unknown>, name: string, extend: Extend): Made {
  const make = namespace[name]
  return (...given) => {
    const made: unknown = typeof make === 'function' ? Reflect.apply(make, namespace, given) : {}
    return isRecord(made) ? Object.assign(made, extend(made)) : made
  }
}

// The characterised Monaco fake, with the panes the whole window opens.
export function appMonacoModule(stub: unknown): Record<string, unknown> {
  const fake = monacoModule(stub)
  const namespace = isRecord(fake['editor']) ? fake['editor'] : {}
  const editor = {
    ...namespace,
    create: extendedMaker(namespace, 'create', withModelExtras),
    createDiffEditor: extendedMaker(namespace, 'createDiffEditor', (made) => {
      const side = Object.assign(made['modifiedSide'] ?? {}, PANE_EXTRAS)
      return { ['getOriginalEditor']: (): unknown => side }
    })
  }
  return { ...fake, editor }
}
