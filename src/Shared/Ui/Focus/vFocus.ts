import type { Directive } from 'vue'

// autofocus fires once per page, so an input a v-if brings back later would
// open without focus and never blur.
export const vFocus: Directive<HTMLElement, boolean | undefined> = {
  ['mounted']: (element, binding) => {
    if (binding.value !== false) element.focus()
  }
}
