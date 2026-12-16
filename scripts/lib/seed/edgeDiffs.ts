import { DAY, HOUR, MINUTE, textPair } from './diffFixture.ts'
import {
  BIG_LEFT,
  BIG_MMD_AFTER,
  BIG_MMD_BEFORE,
  BIG_RIGHT,
  CSV_AFTER,
  CSV_BEFORE,
  MMD_AFTER,
  MMD_BEFORE,
  YAML_AFTER,
  YAML_BEFORE,
  lines,
  wideLines
} from './edgeContents.ts'
import type { DiffFixture } from './fixtureTypes.ts'

const UNCHANGED = 'nothing changed here\nat all\n'
const requestOk = (index: number): string => `${String(index)} INFO  request ok`

// The shapes a demo library never has: huge, empty, identical, too wide, and expiries either side of now.
export const EDGE_DIFFS: readonly DiffFixture[] = [
  {
    name: 'Two-line tweak',
    tags: ['small'],
    age: 10 * MINUTE,
    expiresIn: null,
    from: null,
    payload: textPair(
      { name: 'a.txt', content: 'one\ntwo' },
      { name: 'b.txt', content: 'one\nTWO' }
    )
  },
  {
    name: 'Big config — 5000 lines, 136 changes',
    tags: ['json', 'large', 'perf'],
    age: HOUR,
    expiresIn: null,
    from: null,
    payload: textPair(
      { name: 'huge-before.json', content: BIG_LEFT },
      { name: 'huge-after.json', content: BIG_RIGHT }
    )
  },
  {
    name: 'Very wide lines',
    tags: ['edge-case'],
    age: 2 * HOUR,
    expiresIn: null,
    from: null,
    payload: textPair(
      { name: 'wide-a.log', content: wideLines('A') },
      { name: 'wide-b.log', content: wideLines('B') }
    )
  },
  {
    name: 'Identical files',
    tags: ['edge-case'],
    age: 3 * HOUR,
    expiresIn: null,
    from: null,
    payload: textPair(
      { name: 'same-1.txt', content: UNCHANGED },
      { name: 'same-2.txt', content: UNCHANGED }
    )
  },
  {
    name: 'Brand-new file (nothing on the left)',
    tags: ['edge-case'],
    age: 4 * HOUR,
    expiresIn: null,
    from: null,
    payload: textPair(
      { name: 'missing.ts', content: '' },
      {
        name: 'added.ts',
        content: lines(60, (index) => `export const item${String(index)} = ${String(index)}`)
      }
    )
  },
  {
    // Two .csv names make the toolbar offer Grid: an inserted column, a row swap, a sub-cent nudge.
    name: 'Export totals — grid view',
    tags: ['csv', 'grid'],
    age: 45 * MINUTE,
    expiresIn: null,
    from: null,
    payload: textPair(
      { name: 'totals-before.csv', content: CSV_BEFORE },
      { name: 'totals-after.csv', content: CSV_AFTER }
    )
  },
  {
    name: 'YAML reordered — structure view',
    tags: ['yaml', 'structure'],
    age: 5 * HOUR,
    expiresIn: null,
    from: null,
    payload: textPair(
      { name: 'service-before.yaml', content: YAML_BEFORE },
      { name: 'service-after.yaml', content: YAML_AFTER }
    )
  },
  {
    name: 'Pipeline diagram — diagram view',
    tags: ['mermaid', 'diagram'],
    age: 4 * HOUR,
    expiresIn: null,
    from: null,
    payload: textPair(
      { name: 'pipeline-v1.mmd', content: MMD_BEFORE },
      { name: 'pipeline-v2.mmd', content: MMD_AFTER }
    )
  },
  {
    name: 'Service map — diagram at scale',
    tags: ['mermaid', 'diagram'],
    age: 3 * HOUR,
    expiresIn: null,
    from: null,
    payload: textPair(
      { name: 'service-map-v1.mmd', content: BIG_MMD_BEFORE },
      { name: 'service-map-v2.mmd', content: BIG_MMD_AFTER }
    )
  },
  {
    name: 'Expires in ten minutes',
    tags: ['expiry'],
    age: 23 * HOUR,
    expiresIn: 10 * MINUTE,
    from: null,
    payload: textPair({ name: 'x.txt', content: 'before' }, { name: 'y.txt', content: 'after' })
  },
  {
    name: 'Already expired',
    tags: ['expiry'],
    age: 2 * DAY,
    expiresIn: -HOUR,
    from: null,
    payload: textPair(
      { name: 'old-a.txt', content: 'stale' },
      { name: 'old-b.txt', content: 'gone' }
    )
  },
  {
    name: 'A whole week to live',
    tags: ['expiry'],
    age: 30 * MINUTE,
    expiresIn: 7 * DAY,
    from: null,
    payload: textPair(
      { name: 'week-a.txt', content: 'one' },
      { name: 'week-b.txt', content: 'two' }
    )
  },
  {
    name: 'Incident 4412 — log tail',
    tags: ['imported', 'incident'],
    age: 20 * MINUTE,
    expiresIn: 2 * DAY,
    from: 'Dana — on-call laptop',
    payload: textPair(
      { name: 'before.log', content: lines(400, requestOk) },
      {
        name: 'after.log',
        content: lines(400, (index) =>
          index % 11 ? requestOk(index) : `${String(index)} ERROR upstream 502`
        )
      }
    )
  }
]
