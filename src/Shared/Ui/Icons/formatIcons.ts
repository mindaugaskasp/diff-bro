import type { IconShape } from './IconShape'

export const FORMAT_ICONS: Readonly<Record<string, readonly IconShape[]>> = {
  bold: [
    { t: 'path', d: 'M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z' },
    { t: 'path', d: 'M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z' }
  ],
  italic: [
    { t: 'line', x1: 19, y1: 4, x2: 10, y2: 4 },
    { t: 'line', x1: 14, y1: 20, x2: 5, y2: 20 },
    { t: 'line', x1: 15, y1: 4, x2: 9, y2: 20 }
  ],
  underline: [
    { t: 'path', d: 'M6 3v7a6 6 0 0 0 12 0V3' },
    { t: 'line', x1: 4, y1: 21, x2: 20, y2: 21 }
  ],
  strikethrough: [
    { t: 'path', d: 'M16 4H9a3 3 0 0 0-2.83 4' },
    { t: 'path', d: 'M14 12a4 4 0 0 1 0 8H6' },
    { t: 'line', x1: 4, y1: 12, x2: 20, y2: 12 }
  ],
  braces: [
    { t: 'path', d: 'M7 4a2 2 0 0 0-2 2v2a2 2 0 0 1-2 2 2 2 0 0 1 2 2v2a2 2 0 0 0 2 2' },
    { t: 'path', d: 'M17 4a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2 2 2 0 0 0-2 2v2a2 2 0 0 1-2 2' }
  ],
  quote: [
    { t: 'line', x1: 4, y1: 5, x2: 4, y2: 19 },
    { t: 'line', x1: 9, y1: 7, x2: 20, y2: 7 },
    { t: 'line', x1: 9, y1: 12, x2: 20, y2: 12 },
    { t: 'line', x1: 9, y1: 17, x2: 16, y2: 17 }
  ],
  list: [
    { t: 'line', x1: 9, y1: 6, x2: 20, y2: 6 },
    { t: 'line', x1: 9, y1: 12, x2: 20, y2: 12 },
    { t: 'line', x1: 9, y1: 18, x2: 20, y2: 18 },
    { t: 'circle', cx: 4.5, cy: 6, r: 1.1, isSolid: true },
    { t: 'circle', cx: 4.5, cy: 12, r: 1.1, isSolid: true },
    { t: 'circle', cx: 4.5, cy: 18, r: 1.1, isSolid: true }
  ],
  indent: [
    { t: 'path', d: 'M3 8l4 4-4 4' },
    { t: 'line', x1: 11, y1: 6, x2: 21, y2: 6 },
    { t: 'line', x1: 11, y1: 12, x2: 21, y2: 12 },
    { t: 'line', x1: 11, y1: 18, x2: 21, y2: 18 }
  ],
  outdent: [
    { t: 'path', d: 'M7 8l-4 4 4 4' },
    { t: 'line', x1: 11, y1: 6, x2: 21, y2: 6 },
    { t: 'line', x1: 11, y1: 12, x2: 21, y2: 12 },
    { t: 'line', x1: 11, y1: 18, x2: 21, y2: 18 }
  ],
  'check-square': [
    { t: 'path', d: 'M9 11l3 3L22 4' },
    { t: 'path', d: 'M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11' }
  ],
  'list-ordered': [
    { t: 'line', x1: 10, y1: 6, x2: 21, y2: 6 },
    { t: 'line', x1: 10, y1: 12, x2: 21, y2: 12 },
    { t: 'line', x1: 10, y1: 18, x2: 21, y2: 18 },
    { t: 'path', d: 'M4 4h1v4' },
    { t: 'path', d: 'M4 8h2' },
    { t: 'path', d: 'M4 14h2v1.5H4V17h2' }
  ]
}
