import type { Program } from '../Domain/Program/Program'

export interface EnableAsked {
  // The program the language last ran with, if any.
  readonly known: string | null
  readonly isProgram: (path: string) => boolean
  readonly detect: () => Promise<readonly Program[]>
  readonly pick: () => Promise<string | null>
}

export interface Choice {
  readonly path: string | null
  // Said when a remembered program has gone and another was found.
  readonly notice?: 'redetected'
}

// A remembered program that is still there, else the newest found, else the
// one the user picks.
export async function programForEnable({
  known,
  isProgram,
  detect,
  pick
}: EnableAsked): Promise<Choice> {
  if (known !== null && isProgram(known)) return { path: known }
  const [newest] = await detect()
  if (!newest) return { path: await pick() }
  return known === null ? { path: newest.path } : { path: newest.path, notice: 'redetected' }
}
