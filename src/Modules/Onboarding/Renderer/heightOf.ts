// How tall a drawn note is; before it is drawn, the height it is
// expected to have.
export function heightOf(note: HTMLElement | null, expected: number): number {
  return note && note.offsetHeight > 0 ? note.offsetHeight : expected
}
