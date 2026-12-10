import type { IconShape } from './IconShape'

export const SECURITY_ICONS: Readonly<Record<string, readonly IconShape[]>> = {
  shield: [{ t: 'path', d: 'M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z' }],
  'shield-check': [
    { t: 'path', d: 'M12 2.5 4.5 5.5v5.5c0 4.7 3.2 7.6 7.5 10 4.3-2.4 7.5-5.3 7.5-10V5.5z' },
    { t: 'path', d: 'm9 12 2 2 4-4' }
  ],
  lock: [
    { t: 'rect', x: 4, y: 11, width: 16, height: 10, rx: 2 },
    { t: 'path', d: 'M8 11V7a4 4 0 0 1 8 0v4' }
  ],
  unlock: [
    { t: 'rect', x: 4, y: 11, width: 16, height: 10, rx: 2 },
    { t: 'path', d: 'M8 11V7a4 4 0 0 1 7.7-2.3' }
  ],
  key: [
    { t: 'circle', cx: 7.5, cy: 15.5, r: 5.5 },
    { t: 'path', d: 'm21 2-9.6 9.6' },
    { t: 'path', d: 'm15.5 7.5 3 3L22 7l-3-3' }
  ],
  fingerprint: [
    { t: 'path', d: 'M12 11a2 2 0 0 1 2 2c0 2.5-.4 4.8-1.2 6.9' },
    { t: 'path', d: 'M8.5 13a3.5 3.5 0 0 1 7 0c0 3-.5 5.7-1.5 8' },
    { t: 'path', d: 'M5 13a7 7 0 0 1 14 0c0 1.6-.1 3.2-.4 4.7' },
    { t: 'path', d: 'M5.5 8.5a7.8 7.8 0 0 1 13 0' }
  ]
}
