// Whether the app starts as its person signs in. It is the system's to
// hold, an entry of its own and no stored preference, so it is asked of
// the system and never remembered here.
export interface LoginItem {
  isOn: () => Promise<boolean>
  turn: (isOn: boolean) => Promise<void>
}
