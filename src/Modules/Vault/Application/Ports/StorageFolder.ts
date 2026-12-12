export interface StorageFolder {
  // Where this install's files are, made if it is not there.
  folder(): string
  // Where they are until the person moves them.
  profile(): string
  fileAt(name: string): string
  // Copies what travels and records the folder. A reset passes true: what is
  // in use wins over what sits at the destination.
  moveTo(folder: string, isSourceWinning: boolean): string
}
