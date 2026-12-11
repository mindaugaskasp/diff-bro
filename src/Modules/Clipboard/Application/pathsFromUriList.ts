import { fileUrlToPath } from './fileUrlToPath'

// X11 and Wayland, and the drag-and-drop flavour everywhere. A blank line or a
// # comment is no file URL, so it falls out with everything else that is not.
export function pathsFromUriList(text: string): string[] {
  return text.split(/\r?\n/).flatMap((line) => fileUrlToPath(line) ?? [])
}
