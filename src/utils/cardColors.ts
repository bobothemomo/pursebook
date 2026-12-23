/** Card faces. Older data stored gradient class names, which map to the closest face. */
export const CARD_COLORS = ['#5c1f50', '#10513d', '#263f6b', '#86321c', '#2b2430'];

export function cardColor(value: string): string {
  if (value.startsWith('#')) return value;
  if (value.includes('emerald')) return '#10513d';
  if (value.includes('blue')) return '#263f6b';
  if (value.includes('rose')) return '#86321c';
  if (value.includes('purple')) return '#5c1f50';
  return '#2b2430';
}
