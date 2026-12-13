// Seven characters at the start of a line, then the end of it or a space.
const OPENS = /^<<<<<<<(?: |$)/gm

// How many regions a working copy still shows.
export function conflictTally(text: string | null | undefined): number {
  return (text ?? '').match(OPENS)?.length ?? 0
}
