// The colours a row can be painted with. A name is what gets kept, not a hex:
// the palette can be retuned without migrating a library, and a kept name
// that is not one of these is not a colour. Six and not twenty: at row scale
// the wash carries hue weakly, and a picker offering a distinction the eye
// cannot make wastes the reader's time.
export const ROW_COLORS: readonly {
  readonly id: string
  readonly hex: string
  readonly labelKey: string
}[] = [
  { id: 'rose', hex: '#e9687e', labelKey: 'rowColor.rose' },
  { id: 'amber', hex: '#d68200', labelKey: 'rowColor.amber' },
  { id: 'green', hex: '#18b46d', labelKey: 'rowColor.green' },
  { id: 'teal', hex: '#00afab', labelKey: 'rowColor.teal' },
  { id: 'blue', hex: '#299ff4', labelKey: 'rowColor.blue' },
  { id: 'violet', hex: '#a87eeb', labelKey: 'rowColor.violet' }
]
