// Puts text on the system clipboard.
export type CopyText = (text: string) => Promise<{ readonly ok: boolean }>
