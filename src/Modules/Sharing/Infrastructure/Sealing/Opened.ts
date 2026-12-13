// What opening a sealed file comes to, in the shape the channels have always
// answered with. A refusal carries the sender's name when the reader knows
// the key, and the key itself when they do not.
export type Opened =
  | { readonly ok: true; readonly entry: unknown; readonly from: string; readonly signer: string }
  | {
      readonly ok?: never
      readonly error: string
      readonly from?: string
      readonly signer?: string
    }
