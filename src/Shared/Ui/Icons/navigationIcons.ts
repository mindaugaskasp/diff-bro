import type { IconShape } from './IconShape'

export const NAVIGATION_ICONS: Readonly<Record<string, readonly IconShape[]>> = {
  'sidebar-shown': [
    { t: 'rect', x: 3, y: 4, width: 18, height: 16, rx: 2 },
    { t: 'path', d: 'M5 4h4v16H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', isSolid: true }
  ],
  'sidebar-hidden': [
    { t: 'rect', x: 3, y: 4, width: 18, height: 16, rx: 2 },
    { t: 'path', d: 'M9 4v16' }
  ],
  'chevron-right': [{ t: 'path', d: 'm9 6 6 6-6 6' }],
  'chevron-left': [{ t: 'path', d: 'm15 6-6 6 6 6' }],
  'chevron-up': [{ t: 'path', d: 'm6 15 6-6 6 6' }],
  'chevron-down': [{ t: 'path', d: 'm6 9 6 6 6-6' }],
  'arrow-up': [
    { t: 'path', d: 'M12 19V5' },
    { t: 'path', d: 'm5 12 7-7 7 7' }
  ],
  'arrow-down': [
    { t: 'path', d: 'M12 5v14' },
    { t: 'path', d: 'm19 12-7 7-7-7' }
  ],
  'arrow-right': [
    { t: 'path', d: 'M5 12h14' },
    { t: 'path', d: 'm12 5 7 7-7 7' }
  ],
  'external-link': [
    { t: 'path', d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' },
    { t: 'path', d: 'M15 3h6v6' },
    { t: 'path', d: 'M10 14 21 3' }
  ],
  expand: [
    { t: 'path', d: 'M15 3h6v6' },
    { t: 'path', d: 'M9 21H3v-6' },
    { t: 'path', d: 'm21 3-7 7' },
    { t: 'path', d: 'm3 21 7-7' }
  ],
  maximize: [
    { t: 'path', d: 'M8 3H5a2 2 0 0 0-2 2v3' },
    { t: 'path', d: 'M21 8V5a2 2 0 0 0-2-2h-3' },
    { t: 'path', d: 'M3 16v3a2 2 0 0 0 2 2h3' },
    { t: 'path', d: 'M16 21h3a2 2 0 0 0 2-2v-3' }
  ],
  restore: [
    { t: 'path', d: 'M8 3v3a2 2 0 0 1-2 2H3' },
    { t: 'path', d: 'M21 8h-3a2 2 0 0 1-2-2V3' },
    { t: 'path', d: 'M3 16h3a2 2 0 0 1 2 2v3' },
    { t: 'path', d: 'M16 21v-3a2 2 0 0 1 2-2h3' }
  ],
  menu: [{ t: 'path', d: 'M4 7h16M4 12h16M4 17h16' }],
  'more-horizontal': [
    { t: 'circle', cx: 5, cy: 12, r: 1.4, isSolid: true },
    { t: 'circle', cx: 12, cy: 12, r: 1.4, isSolid: true },
    { t: 'circle', cx: 19, cy: 12, r: 1.4, isSolid: true }
  ],
  grip: [
    { t: 'circle', cx: 9, cy: 6, r: 1.1, isSolid: true },
    { t: 'circle', cx: 9, cy: 12, r: 1.1, isSolid: true },
    { t: 'circle', cx: 9, cy: 18, r: 1.1, isSolid: true },
    { t: 'circle', cx: 15, cy: 6, r: 1.1, isSolid: true },
    { t: 'circle', cx: 15, cy: 12, r: 1.1, isSolid: true },
    { t: 'circle', cx: 15, cy: 18, r: 1.1, isSolid: true }
  ],
  home: [{ t: 'path', d: 'M4 11l8-7 8 7v9H4zM10 20v-5h4v5' }],
  grid: [{ t: 'path', d: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' }],
  x: [{ t: 'path', d: 'M18 6 6 18M6 6l12 12' }],
  check: [{ t: 'path', d: 'M20 6 9 17l-5-5' }],
  minus: [{ t: 'path', d: 'M5 12h14' }],
  plus: [
    { t: 'path', d: 'M5 12h14' },
    { t: 'path', d: 'M12 5v14' }
  ],
  search: [
    { t: 'circle', cx: 11, cy: 11, r: 7 },
    { t: 'line', x1: 21, y1: 21, x2: 16.5, y2: 16.5 }
  ],
  refresh: [
    { t: 'path', d: 'M23 4v6h-6M1 20v-6h6' },
    { t: 'path', d: 'M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15' }
  ],
  swap: [
    { t: 'path', d: 'M4 9h16M16 5l4 4-4 4' },
    { t: 'path', d: 'M20 15H4M8 11l-4 4 4 4' }
  ],
  replace: [
    { t: 'path', d: 'm16 3 4 4-4 4' },
    { t: 'path', d: 'M20 7H9a5 5 0 0 0-5 5' },
    { t: 'path', d: 'm8 21-4-4 4-4' },
    { t: 'path', d: 'M4 17h11a5 5 0 0 0 5-5' }
  ]
}
