// prismjs ships no types; this is the part of its API the mini highlighter uses.
declare module 'prismjs/components/prism-core' {
  export interface PrismToken {
    readonly type: string
    readonly content: string | PrismToken | readonly (string | PrismToken)[]
  }

  interface PrismCore {
    readonly languages: Readonly<Record<string, unknown>>
    tokenize(text: string, grammar: object): (string | PrismToken)[]
  }

  const prismCore: PrismCore
  export default prismCore
}

declare module 'prismjs/components/prism-*'
