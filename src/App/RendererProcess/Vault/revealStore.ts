export function revealStore(name: 'vault' | 'snippets'): void {
  void window.api.storeReveal(name)
}
