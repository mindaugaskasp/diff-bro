export type Emphasis = 'strong' | 'em' | 'ins' | 'del'

export type Inline =
  | { readonly type: 'text' | 'code'; readonly text: string }
  | { readonly type: 'link'; readonly label: string; readonly href: string }
  | { readonly type: Emphasis; readonly inlines: Inline[] }
