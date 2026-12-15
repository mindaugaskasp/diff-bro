export function fileTypeOf(name: string): 'text' | 'spreadsheet' {
  return /\.xlsx$/iu.test(name) ? 'spreadsheet' : 'text'
}
