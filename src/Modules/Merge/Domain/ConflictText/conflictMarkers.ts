// The four lines a conflict is written with. Exactly seven characters, then
// the end of the line or a space before a label: a line that merely starts
// with them is ordinary text.
export const CONFLICT_MARKERS = {
  opens: /^<<<<<<<(?: (.*))?$/,
  ancestor: /^\|\|\|\|\|\|\|(?: (.*))?$/,
  splits: /^=======$/,
  closes: /^>>>>>>>(?: (.*))?$/
} as const
