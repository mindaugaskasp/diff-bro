// What travels between two computers: a snippet or a saved comparison.
export interface SharedEntry {
  readonly kind: 'snippet' | 'diff'
  readonly name: string
  readonly createdAt: number
  readonly expiresAt: number
  readonly snippet?: {
    readonly content: string
    readonly language: string
    readonly tags: string[]
  }
  readonly snapshot?: object
}
