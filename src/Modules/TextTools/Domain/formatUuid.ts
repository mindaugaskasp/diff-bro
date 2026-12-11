type UuidForm = 'canonical' | 'hex' | 'urn' | 'braced'

export interface UuidChoices {
  readonly form?: UuidForm
  readonly isUpper?: boolean
}

type Form = (cased: string) => string

const FORMS: ReadonlyMap<UuidForm, Form> = new Map<UuidForm, Form>([
  ['hex', (cased): string => cased.replaceAll('-', '')],
  ['urn', (cased): string => `urn:uuid:${cased}`],
  ['braced', (cased): string => `{${cased}}`]
])

export function formatUuid(uuid: string, choices: UuidChoices = {}): string {
  const cased = choices.isUpper === true ? uuid.toUpperCase() : uuid.toLowerCase()
  return FORMS.get(choices.form ?? 'canonical')?.(cased) ?? cased
}
