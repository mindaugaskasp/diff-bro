// Only the parts a value diff reads are ever inflated, so the parser of anything
// else (external links, VBA, media, drawings) is never a reachable surface.
const READABLE =
  /^xl\/(workbook\.xml|styles\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/

export function isWorkbookPart(name: string): boolean {
  return READABLE.test(name)
}
