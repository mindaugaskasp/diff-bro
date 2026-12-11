export type PathOutcome<TMatch> = { readonly matches: TMatch[] } | { readonly error: string }
