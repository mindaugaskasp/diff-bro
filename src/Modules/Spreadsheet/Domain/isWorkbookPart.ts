// Nothing else is ever inflated, so its parser is never a reachable surface.
const READABLE =
  /^xl\/(workbook\.xml|styles\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/

export function isWorkbookPart(name: string): boolean {
  return READABLE.test(name)
}
