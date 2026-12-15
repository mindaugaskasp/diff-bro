import { expect } from './fixtures.mjs'

const JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
  'eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.' +
  'SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'

// `boxes` are the boxes that share the free height; every other row keeps its size.
// With a `fill`, that one box takes the free height and the rest keep the minimum.
export const FILLING_TOOLS = [
  {
    tile: 'Base64',
    alias: 'Base64',
    fields: [['Base64 input', 'hello']],
    boxes: ['.tb-in', '.tb-block']
  },
  {
    tile: 'JSON',
    alias: 'JSON',
    fields: [['JSON', '{"a":1,"b":[1,2]}']],
    boxes: ['.hl-text', '.tjs-block', '.tjs-tree'],
    fill: '.tjs-tree'
  },
  {
    tile: 'XML',
    alias: 'XML',
    fields: [['XML', '<a><b x="1">t</b></a>']],
    boxes: ['.txm-in', '.txm-block', '.txm-tree'],
    fill: '.txm-tree'
  },
  { tile: 'JWT', alias: 'JWT Decode', fields: [['JWT', JWT]], boxes: ['.tj-in', '.tj-block'] },
  { tile: 'URL', alias: 'URL', fields: [['URL or text', 'a b&c']], boxes: ['.tur-in', '.tur-out'] },
  { tile: 'Lines', alias: 'Lines', fields: [['Lines', 'b\na']], boxes: ['.tln-in', '.tln-block'] },
  { tile: 'Checksum', alias: 'Checksum', fields: [['Text to hash', 'abc']], boxes: ['.th-in'] },
  {
    tile: 'Regex',
    alias: 'Regex',
    fields: [
      ['Regular expression', 'a'],
      ['Subject text', 'banana'],
      ['Replacement', 'o']
    ],
    boxes: ['.tre-in', '.tre-out', '.tre-preview']
  },
  { tile: 'UUID', alias: 'UUID', fields: [], boxes: ['.tu-out'] },
  {
    tile: 'Epoch',
    alias: 'Epoch / Date',
    fields: [['Unix timestamp', '1753905600']],
    boxes: ['.te-lanes']
  }
]

export async function fillFields(scope, fields) {
  for (const [name, text] of fields) {
    await scope.getByRole('textbox', { name, exact: true }).fill(text)
  }
}

// Runs in the page: the free height left under the panel's last row, and each box's height.
export function measureFill({ bodySelector, rootSelector, boxes }) {
  const min = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue('--tool-box-min')
  )
  const body = document.querySelector(bodySelector)
  const root = (rootSelector && body.querySelector(rootSelector)) || body
  const floor =
    body.getBoundingClientRect().bottom - parseFloat(getComputedStyle(body).paddingBottom)
  const rows = [...root.children].map((n) => n.getBoundingClientRect()).filter((r) => r.height > 0)
  const lowest = Math.max(...rows.map((r) => r.bottom))
  const found = boxes.flatMap((selector) => [...root.querySelectorAll(selector)])
  return {
    min,
    empty: Math.max(0, Math.round(floor - lowest)),
    scrolls: body.scrollHeight > body.clientHeight + 1,
    heights: found.map((n) => Math.round(n.getBoundingClientRect().height)),
    resizable: found
      .filter((n) => n.tagName === 'TEXTAREA' || n.querySelector('textarea'))
      .map(
        (n) => getComputedStyle(n.tagName === 'TEXTAREA' ? n : n.querySelector('textarea')).resize
      )
      .filter((r) => r !== 'none')
  }
}

export const spread = (heights) => Math.max(...heights) - Math.min(...heights)

// Equal shares, or the fill box over the rest held at the minimum.
export function expectShares(tool, fill) {
  const named = `box heights ${fill.heights.join(', ')}`
  if (!tool.fill) {
    expect(spread(fill.heights), named).toBeLessThanOrEqual(2)
    return
  }
  const at = tool.boxes.indexOf(tool.fill)
  const rest = fill.heights.filter((_, i) => i !== at)
  for (const height of rest) expect(Math.abs(height - fill.min), named).toBeLessThanOrEqual(2)
  expect(fill.heights[at], named).toBeGreaterThan(Math.max(...rest) + 20)
}
