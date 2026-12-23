import { optionId } from './optionId'

type ComboboxLinks = Readonly<Record<string, string | boolean | undefined>>

// Focus stays in the search box while the keys walk the list, so the box
// names the option they are on. `active` is null while the list offers none.
export function comboboxLinks(rowsId: string, active: number | null): ComboboxLinks {
  return {
    role: 'combobox',
    'aria-autocomplete': 'list',
    'aria-expanded': active !== null,
    'aria-controls': rowsId,
    'aria-activedescendant': active === null ? undefined : optionId(rowsId, active)
  }
}
