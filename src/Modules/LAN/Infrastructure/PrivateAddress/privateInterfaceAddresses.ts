import { isPrivateAddress } from './isPrivateAddress'

type Entry = Readonly<Record<'internal', boolean>> & {
  readonly address: string
  readonly family: string | number
  readonly scopeid?: number | undefined
}

export type InterfaceTable =
  Readonly<Record<string, readonly Entry[] | null | undefined>> | null | undefined

export interface InterfaceAddress {
  readonly address: string
  readonly family: string | number
  readonly name: string
  readonly scopeid?: number
}

function addressOf(name: string, { address, family, scopeid }: Entry): InterfaceAddress {
  return scopeid === undefined ? { address, family, name } : { address, family, name, scopeid }
}

// The addresses of this machine that sharing may bind to: private ones, on
// interfaces that are not the loopback.
export function privateInterfaceAddresses(table: InterfaceTable): InterfaceAddress[] {
  return Object.entries(table ?? {}).flatMap(([name, entries]) =>
    (entries ?? [])
      .filter((entry) => !entry.internal && isPrivateAddress(entry.address))
      .map((entry) => addressOf(name, entry))
  )
}
