// What a session asks of the server behind it. Each is asked again on every
// request, so a grant changed in Settings takes effect on the next one.
export interface McpHandlers {
  isEnabled(): boolean
  tools(): unknown[]
  toolCall(name: string, args: unknown): unknown
  resources(): unknown[]
  // Null when there is no such resource.
  resourceAt(uri: string): unknown
}
