// PHP with no open tag, by what only PHP writes. A sigil alone is no
// sign: it is a shell expansion, a field of an f-string and a jQuery name
// too.
const SIGNS: readonly RegExp[] = [
  // Unspaced, on a line that ends like a statement: an arrow with room
  // around it claimed shell strings, f-strings and prose.
  /\$[A-Za-z_]\w*->\s*\w[^\n]*[;{,)]\s*$/mu,
  // At column 0: an indented copy is a note quoting PHP.
  /^namespace\s+[\w\\]+\s*;/mu,
  /^use\s+\w+\\[\w\\]*(\s+as\s+\w+)?\s*;/mu,
  // A declaration only: `private $q = makeQ()` is as much TypeScript.
  /\b(public|private|protected)(\s+(static|readonly))*\s+(function\b|[\w|?\\]*\$[A-Za-z_]\w*\s*;)/u,
  // A whole statement: the word in backticks is a changelog about PHP.
  /^[ \t]*(require|include)_once\b[^\n]*;/mu,
  // PHP's array syntax; the same line is a syntax error in JavaScript.
  /^[ \t]*(['"]).*?\1\s*=>/mu
]

export function isPhpSource(text: string): boolean {
  return SIGNS.some((sign) => sign.test(text))
}
