interface FileDrop {
  readonly ['dataTransfer']?: { readonly files?: ArrayLike<File> | undefined } | null | undefined
}

type Apply = (...read: [string, string | undefined, string | undefined]) => void

const textOf = (held: unknown): string | undefined => (typeof held === 'string' ? held : undefined)

async function readOf(file: File): Promise<Readonly<Record<string, unknown>> | null> {
  const path = window.api.getPathForFile(file)
  if (!path) return null
  const read = await window.api.readFile(path)
  return read && !read['error'] ? read : null
}

async function readDropped(file: File, apply: Apply): Promise<void> {
  const read = await readOf(file)
  const content = read?.['content']
  if (typeof content === 'string') apply(content, textOf(read?.['name']), textOf(read?.['path']))
}

// A dropped file's text, loaded into a tool's input. Asking for its path
// registers that path with main's read allowlist.
export function useFileTextDrop(apply: Apply): {
  onDropFile: (dropped: FileDrop) => Promise<void>
} {
  return {
    onDropFile: async (dropped): Promise<void> => {
      const file = dropped.dataTransfer?.files?.[0]
      if (file) await readDropped(file, apply)
    }
  }
}
