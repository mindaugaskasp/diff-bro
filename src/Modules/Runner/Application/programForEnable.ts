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

// A remembered program that is still there, else the first found, else the
// one the user picks.
export async function programForEnable({
  known,
  isProgram,
  detect,
  pick
}: EnableAsked): Promise<Choice> {
  if (known !== null && isProgram(known)) return { path: known }
  const [first] = await detect()
  if (!first) return { path: await pick() }
  return known === null ? { path: first.path } : { path: first.path, notice: 'redetected' }
}
