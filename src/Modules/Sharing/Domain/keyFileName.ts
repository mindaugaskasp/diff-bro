// The name a key file is offered under: after the key's name, or after its
// fingerprint where the name leaves nothing a file can be called.
export function keyFileName(label: string, fingerprint: string): string {
  const slug = label.replaceAll(/[^\w.-]+/g, '-').replaceAll(/^-+|-+$/g, '')
  const stem = slug === '' ? `diffbro-public-key-${fingerprint}` : `${slug}-diffbro-key`
  return `${stem}.diffbrokey`
}
