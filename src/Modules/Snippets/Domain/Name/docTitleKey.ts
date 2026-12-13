// The catalogue key of the document's title.
export function docTitleKey(shown: {
  readonly isNew: boolean
  readonly isEditing: boolean
}): string {
  if (shown.isNew) return 'snippetEditorDialog.newSnippetTitle'
  return shown.isEditing ? 'snippetEditorDialog.editSnippet' : 'snippetEditorDialog.snippet'
}
