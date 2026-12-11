// What a tool answers a client: text, and whether it is a refusal.
export interface ToolAnswer {
  readonly content: readonly { readonly type: 'text'; readonly text: string }[]
  readonly isError?: true
}
