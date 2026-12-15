import type { Result } from '../../../../Shared/Kernel/Result'
import { err } from '../../../../Shared/Kernel/err'
import { ok } from '../../../../Shared/Kernel/ok'
import type { Draft } from './Draft'
import { MAX_IMPORT_BYTES } from './maxImportBytes'
import { vsCodeDrafts } from './vsCodeDrafts'

const FALLBACK_NAME = 'Imported snippet'

function fileStem(fileName: string): string {
  const stem = fileName.replace(/^.*[/\\]/u, '').replace(/\.[^.]+$/u, '')
  return stem === '' ? FALLBACK_NAME : stem
}

function draftsOf(text: string, fileName: string): Draft[] {
  const drafts = /\.json$/iu.test(fileName) ? vsCodeDrafts(text) : null
  if (drafts) return drafts
  if (text.trim() === '') return []
  return [{ name: fileStem(fileName), content: text, language: 'auto', tags: ['imported'] }]
}

// A picked file as snippet drafts. The file is anyone's, so it is capped and
// its shape is checked here, and each draft is sealed before it is kept. A
// VS Code snippets .json becomes one draft an entry; anything else, a .json
// of another shape included, is one draft named after the file.
export function parseSnippetImport(
  text: unknown,
  fileName = ''
): Result<Draft[], 'bad-input' | 'too-large'> {
  if (typeof text !== 'string') return err('bad-input')
  return text.length > MAX_IMPORT_BYTES ? err('too-large') : ok(draftsOf(text, fileName))
}
