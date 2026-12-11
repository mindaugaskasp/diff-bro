// The system clipboard, by what this module does with it.
export interface Pasteboard {
  text(): string
  putText(text: string): void
  clear(): void
  // One flavour of what is on it. A second one adds to the first.
  putFlavour(format: string, bytes: Buffer): void
}
