// A text split after each newline, so a line carries its own ending and a
// file that mixes endings survives the round trip byte for byte.
export function rawLines(text: string | null | undefined): string[] {
  return (text ?? '').split(/(?<=\n)/)
}
