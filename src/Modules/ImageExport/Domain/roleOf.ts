import type { SYNTAX_ROLES } from './syntaxRoles'

export type SyntaxRole = (typeof SYNTAX_ROLES)[number] | ''

// The editor names a token root.detail.language, so the root picks the
// role. What is not here stays plain: names and punctuation are most of a
// line, and colouring them is what stops the rest from standing out.
const ROLE_OF_ROOT: ReadonlyMap<string, SyntaxRole> = new Map<string, SyntaxRole>([
  ['keyword', 'keyword'],
  ['string', 'string'],
  ['number', 'number'],
  ['constant', 'number'],
  ['comment', 'comment'],
  ['tag', 'property'],
  ['type', 'property'],
  ['attribute', 'property']
])

// A key and what an attribute holds are a string and an attribute to the
// editor and not to a reader: the key names a field, the other is text.
const REFINED: ReadonlyMap<string, SyntaxRole> = new Map<string, SyntaxRole>([
  ['string.key', 'property'],
  ['attribute.value', 'string']
])

// The role a token of the editor's is painted in; none for plain text.
export function roleOf(type: unknown): SyntaxRole {
  const [root = '', detail = ''] = (typeof type === 'string' ? type : '').split('.')
  return REFINED.get(`${root}.${detail}`) ?? ROLE_OF_ROOT.get(root) ?? ''
}
