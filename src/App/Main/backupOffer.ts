const held: { offer: () => void } = { offer: (): void => undefined }

// The Backup module starts after the vault, so its offer is lent here once it has.
export const BACKUP_OFFER = {
  lend: (offer: () => void): void => {
    held.offer = offer
  },
  offer: (): void => {
    held.offer()
  }
}
