// A number of a list by its place, or what stands for a place it lacks.
export function numberAt(numbers: ArrayLike<number>, index: number, fallback = 0): number {
  return numbers[index] ?? fallback
}
