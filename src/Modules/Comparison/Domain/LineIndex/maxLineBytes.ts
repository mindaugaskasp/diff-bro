// Longer lines exist, a minified bundle is one, but nothing can show one.
// Past this a line's tail is not read; its digest still covers the whole
// line, so equality stays honest where the text is clipped.
export const MAX_LINE_BYTES = 64 * 1024
