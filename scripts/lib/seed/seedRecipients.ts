import { newIdentityKeys } from '../../../src/Modules/Sharing/Infrastructure/Identity/newIdentityKeys.ts'
import type { RecipientSeed } from './workerContract.ts'

// The prefix is how --clean recognises a seeded key: fingerprints are new every run.
export const SEED_KEY_PREFIX = 'Seed — '
export const MANY_KEYS = 30

const TEAM_NAMES = [
  'Alice',
  'Bob',
  'Carol',
  'Dovydas',
  'Eglė',
  'Frank',
  'Greta',
  'Henrikas',
  'Ingrid',
  'Jonas',
  'Rūta',
  'Tomas'
]

interface Person {
  readonly who: string
  readonly email: string | null
}

const addressOf = (who: string): string => `${who.split(' ', 1).join('').toLowerCase()}@example.com`

const smallTeam = (): Person[] =>
  ['Alice (MacBook)', 'Bob (workstation)', 'Carol (laptop)'].map((who) => ({
    who,
    email: addressOf(who)
  }))

// Past a handful the picker searches and scrolls; two have no address, for the "Create file" fallback.
const wholeOrg = (): Person[] =>
  Array.from({ length: MANY_KEYS }, (_unused, index) => {
    const who = `${TEAM_NAMES[index % TEAM_NAMES.length] ?? ''} ${String(index + 1).padStart(2, '0')}`
    return { who, email: index < MANY_KEYS - 2 ? addressOf(who) : null }
  })

export const seedRecipients = (isWholeOrg: boolean): RecipientSeed[] =>
  (isWholeOrg ? wholeOrg() : smallTeam()).map(({ who, email }) => ({
    label: `${SEED_KEY_PREFIX}${who}`,
    email,
    pub: newIdentityKeys().pub
  }))
