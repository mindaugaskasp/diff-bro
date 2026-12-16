// A chord the footer names; the renderer spells it for the platform.
export type FooterKey = 'enter' | 'modC' | 'modEnter' | 'modS'

export interface FooterHint {
  readonly key: FooterKey
  readonly labelKey: string
}

export interface FooterCrumb {
  readonly key: string
  readonly lang?: string
  readonly groupKey?: string
  readonly name?: string
}

export interface FooterLine {
  readonly crumb: FooterCrumb | null
  readonly hints: readonly FooterHint[]
}
