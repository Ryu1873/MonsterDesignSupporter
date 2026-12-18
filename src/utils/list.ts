export function moveArrayItem<T>(
  items: T[],
  index: number,
  delta: -1 | 1
): T[] {
  const targetIndex = index + delta;
  if (
    index < 0 ||
    index >= items.length ||
    targetIndex < 0 ||
    targetIndex >= items.length
  ) {
    return items;
  }
  const copy = [...items];
  const temp = copy[index];
  copy[index] = copy[targetIndex];
  copy[targetIndex] = temp;
  return copy;
}
