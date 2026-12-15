// Files Sharing reads and writes where the person chose. What is read is
// untrusted: it is size-capped before it is parsed.
export interface ShareFiles {
  // The JSON a file holds, or undefined when it cannot be read as one.
  jsonAt(path: string): Promise<unknown>
  // The text a file holds, or null when it cannot be read.
  textAt(path: string): Promise<string | null>
  keepText(path: string, text: string): Promise<void>
  // Writes beside the path picked, under a name of the app's own: the person
  // chooses the folder, never the name. Answers where it was written.
  keepBeside(picked: string, name: string, text: string): Promise<string>
  nameOf(path: string): string
}
