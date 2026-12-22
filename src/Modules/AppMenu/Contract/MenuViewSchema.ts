import { z } from '../../../Shared/Kernel/z'

// What the window shows that a native View row names.
export const MenuViewSchema = z.object({
  isSidebarHidden: z.boolean(),
  isDarkGround: z.boolean()
})

export type MenuView = z.infer<typeof MenuViewSchema>
