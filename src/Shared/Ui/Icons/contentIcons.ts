import type { IconShape } from './IconShape'

export const CONTENT_ICONS: Readonly<Record<string, readonly IconShape[]>> = {
  diagram: [
    { t: 'rect', x: 3, y: 3, width: 8, height: 8, rx: 2 },
    { t: 'rect', x: 13, y: 13, width: 8, height: 8, rx: 2 },
    { t: 'path', d: 'M7 11v4a2 2 0 0 0 2 2h4' }
  ],
  stream: [
    { t: 'path', d: 'M5 4h14' },
    { t: 'path', d: 'M5 20h14' },
    { t: 'rect', x: 3, y: 9, width: 18, height: 6, rx: 1 }
  ],
  inbox: [
    { t: 'path', d: 'M22 12h-6l-2 3h-4l-2-3H2' },
    {
      t: 'path',
      d: 'M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z'
    }
  ],
  'git-merge': [
    { t: 'circle', cx: '18', cy: '18', r: '3' },
    { t: 'circle', cx: '6', cy: '6', r: '3' },
    { t: 'path', d: 'M6 21V9a9 9 0 0 0 9 9' }
  ],
  file: [
    { t: 'path', d: 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z' },
    { t: 'path', d: 'M14 2v4a2 2 0 0 0 2 2h4' }
  ],
  'file-text': [
    { t: 'path', d: 'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z' },
    { t: 'path', d: 'M14 2v4a2 2 0 0 0 2 2h4M8 13h8M8 17h5' }
  ],
  message: [{ t: 'path', d: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z' }],
  database: [
    { t: 'path', d: 'M3 5c0-1.66 4-3 9-3s9 1.34 9 3-4 3-9 3-9-1.34-9-3z' },
    { t: 'path', d: 'M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5M3 12c0 1.66 4 3 9 3s9-1.34 9-3' }
  ],
  terminal: [{ t: 'path', d: 'm4 17 6-6-6-6M12 19h8' }],
  folder: [
    {
      t: 'path',
      d: 'M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z'
    }
  ],
  table: [
    { t: 'rect', x: 3, y: 4, width: 18, height: 16, rx: 2 },
    { t: 'path', d: 'M3 10h18M3 15h18M9 4v16M15 4v16' }
  ],
  code: [{ t: 'path', d: 'm8 8-4 4 4 4M16 8l4 4-4 4' }],
  diff: [{ t: 'path', d: 'M7 4v6M4 7h6M4 17h6M15 4h5v16h-5' }],
  compare: [{ t: 'path', d: 'M7 4v6M4 7h6M4 17h6M15 4h5v16h-5' }],
  sparkle: [{ t: 'path', d: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z' }],
  bulb: [
    {
      t: 'path',
      d: 'M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5'
    },
    { t: 'path', d: 'M9 18h6M10 22h4' }
  ],
  alert: [
    { t: 'circle', cx: 12, cy: 12, r: 9 },
    { t: 'path', d: 'M12 8v5M12 16h.01' }
  ],
  clock: [
    { t: 'circle', cx: 12, cy: 12, r: 9 },
    { t: 'path', d: 'M12 7v5l3.5 2' }
  ],
  calendar: [
    { t: 'rect', x: 3, y: 5, width: 18, height: 16, rx: 2 },
    { t: 'path', d: 'M3 9h18M8 3v4M16 3v4' }
  ],
  hash: [{ t: 'path', d: 'M4 9h16M4 15h16M10 3 8 21M16 3l-2 18' }],
  regex: [
    { t: 'path', d: 'M8 4 5 12l3 8M16 4l3 8-3 8' },
    { t: 'path', d: 'M12 9v6M9.5 10.5l5 3M14.5 10.5l-5 3' }
  ],
  binary: [
    { t: 'rect', x: 3, y: 5, width: 18, height: 14, rx: 2 },
    { t: 'path', d: 'm10 10-2 2 2 2M14 10l2 2-2 2' }
  ],
  tag: [
    {
      t: 'path',
      d: 'M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z'
    },
    { t: 'circle', cx: 7.5, cy: 7.5, r: 1.1, isSolid: true }
  ]
}
