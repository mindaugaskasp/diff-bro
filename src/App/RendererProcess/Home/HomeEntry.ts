export interface HomeEntry {
  readonly id?: string
  readonly name: string
  readonly format?: string | null
  readonly language?: string
  readonly detected?: string
  readonly tags?: readonly string[]
  readonly createdAt?: number
  readonly updatedAt?: number | undefined
}
