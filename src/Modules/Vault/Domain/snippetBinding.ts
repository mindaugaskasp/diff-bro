// What a snippet's box is bound to. The window and the MCP reader both build
// it: any drift between them reads as tamper.
export function snippetBinding(id: unknown, salt: unknown, createdAt: unknown): string {
  return [id, salt, createdAt].join('|')
}
