// #276: the styles and tables the render draws with. Token-driven, so one sheet
// serves every theme.
export const CSS = `
.dk-icon { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.monogram[data-dk] { width: var(--control-h-sm); height: var(--control-h-sm); display: grid; place-items: center; border: 0; border-radius: var(--radius-lg); background: var(--well) !important; color: var(--glyph) !important; font-size: var(--font-lg) !important; }
.dk-kind { flex: none; color: var(--text-meta); font-size: var(--font-xs); }
.row .row-2-meta, .diff .l2 { gap: 8px !important; }
.tag-word { color: var(--text-meta) !important; }
.ts-head { height: 24px !important; margin-top: 6px; padding-left: calc(18px + var(--depth) * var(--space-4)) !important; padding-right: 18px !important; font-size: var(--font-xs) !important; color: var(--text-meta) !important; }
.ts-head:hover { color: var(--text) !important; }
.ts-head .ts-chev { order: 9; opacity: 0; }
.ts-head:hover .ts-chev, .ts-head[aria-expanded='false'] .ts-chev { opacity: 1; }
.ts-head[aria-expanded='true'] .ts-count { display: none; }
.row, .diff { margin: 0 8px !important; }
.ts-rows > .row, .ts-rows > .diff { padding-left: calc((var(--depth) - 1) * var(--space-4)) !important; }
.row .entry, .diff .stack { padding-left: 10px !important; }
.row[data-color] { background: color-mix(in srgb, var(--snip-ink) 8%, transparent) !important; box-shadow: none !important; }
.row[data-color] .glyph-well { background: color-mix(in srgb, var(--snip-ink) 22%, var(--bg-card)) !important; color: color-mix(in srgb, var(--snip-ink) 45%, var(--text)) !important; }
.ql-res:not(.section):not(.dk-tool) .ql-kind, .ql-res .tag-word .tw-label, .ql-res .tag-word .tw-more { display: none !important; }
.ql-res.group-start { margin-top: 0 !important; border-top-color: transparent !important; padding-top: var(--space-2) !important; }
.ql-res .ql-kind { text-transform: none !important; letter-spacing: 0 !important; font-size: var(--font-xs) !important; color: var(--text-meta) !important; }
.ql-res.dk-tool .monogram { background: var(--btn-face) !important; color: var(--text-hint) !important; }
.dk-label { list-style: none; height: 24px; display: flex; align-items: center; margin-top: 6px; padding: 0 8px; font-size: var(--font-xs); font-weight: 600; color: var(--text-meta); }
.dk-label:first-child { margin-top: 0; }
.dk-hint { display: inline-flex; align-items: center; gap: 6px; font-size: var(--font-xs); color: var(--text-hint); }
.dk-foot { flex: none; height: 34px; display: flex; align-items: center; gap: 18px; padding: 0 var(--space-4); border-top: 1px solid color-mix(in srgb, var(--text) 10%, transparent); font-size: var(--font-xs); color: var(--text-meta); }
.dk-foot span { display: inline-flex; align-items: center; gap: 6px; }
`

export const ICON = {
  message: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  document:
    'M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7zM14 2v4a2 2 0 0 0 2 2h4M8 13h8M8 17h5',
  database:
    'M3 5c0-1.66 4-3 9-3s9 1.34 9 3-4 3-9 3-9-1.34-9-3zM21 12c0 1.66-4 3-9 3s-9-1.34-9-3M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5',
  braces:
    'M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1',
  terminal: 'm4 17 6-6-6-6M12 19h8',
  code: 'm8 8-4 4 4 4M16 8l4 4-4 4',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  diagram:
    'M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9',
  table: 'M3 4h18v16H3zM3 10h18M3 15h18M9 4v16M15 4v16',
  link: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'
}

// monogram letters the app drew before #276 → [icon, kind word]
export const KIND = {
  CL: ['message', 'Claude prompt'],
  URL: ['link', 'URL'],
  MMD: ['diagram', 'Diagram'],
  SQL: ['database', 'SQL'],
  JSON: ['braces', 'JSON'],
  YAML: ['braces', 'YAML'],
  XML: ['braces', 'XML'],
  HTML: ['code', 'HTML'],
  CSV: ['table', 'CSV'],
  XLSX: ['table', 'Spreadsheet'],
  CSS: ['code', 'CSS'],
  TS: ['code', 'TypeScript'],
  JS: ['code', 'JavaScript'],
  PY: ['code', 'Python'],
  GO: ['code', 'Go'],
  RS: ['code', 'Rust'],
  JAVA: ['code', 'Java'],
  PHP: ['code', 'PHP'],
  SH: ['terminal', 'Shell'],
  CURL: ['terminal', 'curl'],
  DKR: ['terminal', 'Dockerfile'],
  MD: ['document', 'Markdown'],
  TXT: ['document', 'Plain text'],
  JIRA: ['list', 'Jira'],
  '': ['document', 'Plain text']
}
