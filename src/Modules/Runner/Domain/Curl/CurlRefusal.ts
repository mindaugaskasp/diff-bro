// Why a curl snippet is not run. A character is named when one is to blame.
export interface CurlRefusal {
  readonly error: 'not-curl' | 'shell-syntax' | 'several-commands' | 'unclosed-quote'
  readonly char?: string
}
