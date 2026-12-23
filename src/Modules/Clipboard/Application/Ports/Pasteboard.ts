import type { Flavour } from '../Flavour'

// The system clipboard, by what this module does with it.
export interface Pasteboard {
  text(): Promise<string>
  putText(text: string): Promise<void>
  // Replaces what is on it with every flavour at once.
  putFlavours(flavours: readonly Flavour[]): Promise<void>
}
