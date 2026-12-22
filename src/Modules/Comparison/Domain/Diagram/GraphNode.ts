export interface GraphNode {
  readonly id: string
  readonly label: string
  readonly shape?: string | null
  readonly isGroup?: boolean
  readonly parentId?: string | null
}
