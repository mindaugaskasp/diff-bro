export interface Reply {
  readonly jsonrpc: '2.0'
  readonly id: unknown
  readonly ['result']?: unknown
  readonly error?: { readonly code: number; readonly message: string }
}
