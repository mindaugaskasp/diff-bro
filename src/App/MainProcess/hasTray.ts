// Windows only: a desktop whose tray support is uneven, GNOME without an
// extension, would strand the window rather than keep it.
export function hasTray(platform: string): boolean {
  return platform === 'win32'
}
