import { type Ref, type ShallowRef, onMounted, ref } from 'vue'

// What is drawn first sets the floor, so filtering it down never resizes the dialog around it.
export function useHeldHeight(
  held: Readonly<ShallowRef<HTMLElement | null>>
): Ref<{ minHeight: string }> {
  const heldStyle = ref({ minHeight: '0px' })
  onMounted(() => {
    if (held.value) heldStyle.value = { minHeight: `${held.value.offsetHeight.toString()}px` }
  })
  return heldStyle
}
