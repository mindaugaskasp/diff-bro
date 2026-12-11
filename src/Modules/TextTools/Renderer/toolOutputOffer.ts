import { shallowRef } from 'vue'

export interface OutputOffer {
  readonly read: () => string
  readonly language: () => string
}

// What the open tool panel holds that is worth keeping. The panels have no
// common output, so each offers its own and the dialog's actions row reads it.
// Reactive, because a panel offers on its own mount, after the dialog around it
// has already rendered.
export const TOOL_OUTPUT_OFFER = shallowRef<OutputOffer | null>(null)
