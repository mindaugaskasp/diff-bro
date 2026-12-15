// The environment variable the PowerShell hand-off reads the staged path from.
// The path travels here and is never put into the script, so a name cannot
// break out of a string and inject a command.
export const WIN_CLIP_PATH_ENV = 'DIFFBRO_CLIP_PATH'
