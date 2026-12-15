// jQuery wrote `$x = …;` for years, so it takes a second one at column 0,
// and since a dot joins strings in PHP, a dotted call on a sigil name rules
// it out.
const ASSIGNMENT = /^\$[A-Za-z_]\w*\s*(\[[^\]]*\]\s*)?\??=[^=][^\n]*;[ \t]*$/gmu
const SIGIL_MEMBER = /\$[A-Za-z_]\w*\.[A-Za-z_]\w*\s*[(.]/u

// Whether a text assigns to sigil names the way PHP does. The weakest
// sign of PHP, asked last.
export function isPhpAssignment(text: string): boolean {
  return (text.match(ASSIGNMENT) ?? []).length >= 2 && !SIGIL_MEMBER.test(text)
}
