// The one place the theme in use is stamped on the document.
export function applyTheme(theme: string): void {
  document.documentElement.dataset['theme'] = theme
}
