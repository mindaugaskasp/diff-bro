import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import type { DiffLine } from './DiffLine'
import { diffLines } from './diffLines'

const ENTITIES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' }

const escapeHtml = (text: string): string =>
  text.replaceAll(/[&<>]/gu, (found) => ENTITIES[found] ?? found)

const STYLE = `
  body{margin:0;background:#f6f8fa;color:#1f2328;font:13px/1.6 -apple-system,Segoe UI,Roboto,sans-serif}
  .wrap{max-width:1100px;margin:0 auto;padding:28px 20px}
  h1{font-size:16px;margin:0 0 4px}
  .sub{color:#57606a;font-size:12px;margin:0 0 18px}
  table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #d0d7de;border-radius:6px;overflow:hidden;
    font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px}
  td{padding:0 8px;white-space:pre;vertical-align:top}
  td.ln{width:1%;text-align:right;color:#8c959f;user-select:none;background:#f6f8fa}
  td.sg{width:1%;text-align:center;color:#8c959f;user-select:none}
  tr.add{background:#e6ffec} tr.add td.sg{color:#1a7f37}
  tr.del{background:#ffebe9} tr.del td.sg{color:#cf222e}
`

const ROW_CLASSES = { '+': 'add', '-': 'del', ' ': 'ctx' }

const numberCell = (line: number | null): string => `<td class="ln">${line?.toString() ?? ''}</td>`

function rowHtml(line: DiffLine): string {
  const cells = `<td class="sg">${escapeHtml(line.sign.trim())}</td><td>${escapeHtml(line.text)}</td>`
  return `<tr class="${ROW_CLASSES[line.sign]}">${numberCell(line.oldNo)}${numberCell(line.newNo)}${cells}</tr>`
}

export interface PageNames {
  readonly leftName?: string | undefined
  readonly rightName?: string | undefined
}

// A comparison as one HTML document to paste into a ticket: its style is
// inline and it loads nothing, so it opens anywhere, and every piece of
// text from the files is escaped on its way in.
export function diffToHtml(
  ...[leftText, rightText, names = {}]: [string, string, PageNames?]
): Result<string, 'too-large'> {
  const lines = diffLines(leftText, rightText)
  if (!lines.ok) return lines
  const { leftName = 'Left', rightName = 'Right' } = names
  const title = `${escapeHtml(leftName)} ↔ ${escapeHtml(rightName)}`
  return ok(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title} — Diff Bro</title>
<style>${STYLE}</style></head>
<body><div class="wrap">
<h1>${title}</h1>
<p class="sub">Generated offline by Diff Bro — nothing left this machine.</p>
<table><tbody>${lines.value.map(rowHtml).join('')}</tbody></table>
</div></body></html>`)
}
