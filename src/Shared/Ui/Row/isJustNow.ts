// Under a minute old: the age ageOf calls "now".
export const isJustNow = (stamp: number): boolean => Date.now() - stamp < 60_000
