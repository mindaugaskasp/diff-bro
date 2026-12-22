export interface Streams {
  // Asked late: reading the names parses the whole library, and a piped run
  // never reaches the question that needs them.
  readonly names: () => string[]
  readonly input: NodeJS.ReadableStream & { readonly isTTY?: boolean }
  readonly output: NodeJS.WritableStream & { readonly isTTY?: boolean; readonly columns?: number }
  readonly environment: Readonly<Record<string, string | undefined>>
}
