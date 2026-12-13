export interface SideFile {
  readonly name: string
  readonly content?: unknown
}

// What a comparison holds, as the readers of its sides see it.
export interface ComparedState {
  readonly mode?: unknown
  readonly left?: SideFile | null | undefined
  readonly right?: SideFile | null | undefined
  readonly pasteLeft?: string | undefined
  readonly pasteRight?: string | undefined
  readonly pasteLeftFile?: SideFile | null | undefined
  readonly pasteRightFile?: SideFile | null | undefined
}

// The two compared sides, whether files were loaded or text was pasted.
export function comparedSides(compared: ComparedState): [SideFile, SideFile] {
  if (compared.mode !== 'paste') {
    return [
      compared.left ?? { name: 'Left', content: '' },
      compared.right ?? { name: 'Right', content: '' }
    ]
  }
  return [
    compared.pasteLeftFile ?? { name: 'Left', content: compared.pasteLeft },
    compared.pasteRightFile ?? { name: 'Right', content: compared.pasteRight }
  ]
}
