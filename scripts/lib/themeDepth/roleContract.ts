export interface RolePair {
  readonly key: string
  readonly a: string
  readonly b: string
  readonly min: number
  readonly kind: 'text' | 'surface' | 'border' | 'control'
  readonly themes?: readonly string[]
}

const GLYPH_HUES = [
  'diff',
  'snippet',
  'received',
  'encode',
  'format',
  'generate',
  'inspect',
  'secure'
]

const PLAIN_GROUNDS = ['bg', 'bg-panel', 'bg-raised', 'bg-elevated', 'field-face']
const KEYLINE_THEMES = ['contrast', 'beacon', 'volcano']

const inkPairs = (ink: string, grounds: readonly string[]): RolePair[] =>
  grounds.map((ground) => ({ key: `${ink}/${ground}`, a: ink, b: ground, min: 4.5, kind: 'text' }))

const ringPairs = (grounds: readonly string[]): RolePair[] =>
  grounds.map((ground) => ({
    key: `focus-ring/${ground}`,
    a: 'focus-ring',
    b: ground,
    min: 3.0,
    kind: 'control'
  }))

// Floors are calibrated to the shipping themes: raise them, never lower one to pass a flat theme.
export const ROLE_CONTRACT: readonly RolePair[] = [
  { key: 'text/bg', a: 'text', b: 'bg', min: 4.5, kind: 'text' },
  { key: 'text/panel', a: 'text', b: 'bg-panel', min: 4.5, kind: 'text' },
  { key: 'dim/panel', a: 'text-dim', b: 'bg-panel', min: 3.0, kind: 'text' },
  { key: 'onAccent/accent', a: 'text-on-accent', b: 'accent', min: 4.5, kind: 'text' },
  { key: 'onDanger/danger', a: 'text-on-danger', b: 'danger-bg', min: 4.5, kind: 'text' },
  { key: 'raised/canvas', a: 'bg-raised', b: 'bg-canvas', min: 1.04, kind: 'surface' },
  { key: 'panel/bg', a: 'bg-panel', b: 'bg', min: 1.03, kind: 'surface' },
  { key: 'border/panel', a: 'border', b: 'bg-panel', min: 1.11, kind: 'border' },
  { key: 'btn-hover/panel', a: 'btn-face-hover', b: 'bg-panel', min: 1.15, kind: 'control' },
  { key: 'btn-label/hover', a: 'text', b: 'btn-face-hover', min: 4.5, kind: 'text' },
  { key: 'btn-edge/panel', a: 'btn-edge', b: 'bg-panel', min: 3.0, kind: 'control' },
  // A hard resting keyline is the contract of these two themes.
  {
    key: 'btn-rest-edge/panel',
    a: 'btn-rest-edge',
    b: 'bg-panel',
    min: 3.0,
    kind: 'control',
    themes: ['contrast', 'beacon']
  },
  { key: 'pin-ink/panel', a: 'pin-ink', b: 'bg-panel', min: 3.0, kind: 'control' },
  // A primary's hover must move at least as visibly as the neutral .btn's hover step.
  { key: 'pri-edge/accent', a: 'btn-primary-edge', b: 'accent', min: 1.5, kind: 'control' },
  { key: 'accent-ink/panel', a: 'accent-ink', b: 'bg-panel', min: 4.5, kind: 'text' },
  // Monaco's own weakest band is the bar a diff band must clear.
  { key: 'add-line/bg', a: 'diff-add-line', b: 'bg', min: 1.2, kind: 'surface' },
  { key: 'del-line/bg', a: 'diff-del-line', b: 'bg', min: 1.2, kind: 'surface' },
  { key: 'text/add-line', a: 'text', b: 'diff-add-line', min: 4.5, kind: 'text' },
  { key: 'text/del-line', a: 'text', b: 'diff-del-line', min: 4.5, kind: 'text' },
  { key: 'meta/panel', a: 'text-meta', b: 'bg-panel', min: 4.5, kind: 'text' },
  { key: 'card/panel', a: 'bg-card', b: 'bg-panel', min: 1.04, kind: 'surface' },
  { key: 'text/select', a: 'text', b: 'select-wash', min: 4.5, kind: 'text' },
  ...inkPairs('danger-ink', PLAIN_GROUNDS),
  ...inkPairs('success-ink', PLAIN_GROUNDS),
  ...inkPairs('warning-ink', PLAIN_GROUNDS),
  ...inkPairs('text-meta', ['bg-elevated', 'field-face']),
  ...inkPairs('accent-ink', ['bg-elevated', 'row-hover', 'field-face']),
  ...ringPairs(PLAIN_GROUNDS),
  {
    key: 'btn-edge/bg-elevated',
    a: 'btn-edge',
    b: 'bg-elevated',
    min: 3.0,
    kind: 'control',
    themes: KEYLINE_THEMES
  },
  ...GLYPH_HUES.map((hue): RolePair => ({
    key: `glyph/${hue}`,
    a: `glyph-${hue}`,
    b: `well-${hue}`,
    min: 4.5,
    kind: 'text'
  }))
]
