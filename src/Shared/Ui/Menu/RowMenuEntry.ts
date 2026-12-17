export type RowMenuEntry =
  | {
      readonly kind: 'action'
      readonly action: string
      readonly label: string
      readonly icon: string
      readonly tip?: string
      readonly isChecked?: boolean
      readonly isDisabled?: boolean
      readonly isDanger?: boolean
    }
  | {
      readonly kind: 'swatches'
      readonly action: string
      readonly label: string
      readonly choices: readonly {
        readonly id: string
        readonly label: string
        readonly hex: string | null
        readonly isChecked: boolean
      }[]
    }
  | { readonly kind: 'separator' }
