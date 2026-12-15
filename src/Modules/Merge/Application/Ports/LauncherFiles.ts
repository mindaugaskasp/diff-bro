// The two launcher scripts on disk, beside the terminal command.
export interface LauncherFiles {
  // Someone else's file of that name: theirs to keep.
  isOccupied(path: string): boolean
  // Throws when the script cannot be written.
  keepScript(path: string, script: string): void
  // Removes a launcher this app wrote, and leaves any other file alone.
  removeOwn(path: string): void
}
