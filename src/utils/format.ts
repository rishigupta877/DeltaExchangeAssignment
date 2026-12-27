/** Placeholder for a value that has not arrived yet. */
export const EMPTY = '\u2013';

/** Groups thousands by hand: `Intl` is slow for text that changes this often. */
function groupThousands(fixed: string): string {
  const [whole, decimals] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decimals === undefined ? grouped : `${grouped}.${decimals}`;
}

export function formatNumber(value: number, decimals: number): string {
  return groupThousands(value.toFixed(decimals));
}

export function formatCompact(value: number): string {
  const units = [
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ] as const;
  for (const [size, suffix] of units) {
    if (Math.abs(value) >= size) {
      return `${(value / size).toFixed(2)}${suffix}`;
    }
  }
  return value.toFixed(2);
}

/** Formats a fraction as a signed percentage: 0.0123 becomes "+1.23%". */
export function formatPercent(fraction: number, decimals = 2): string {
  const text = (fraction * 100).toFixed(decimals);
  // Avoids "-0.00%" and "+0.00%".
  if (Number(text) === 0) {
    return `${(0).toFixed(decimals)}%`;
  }
  return `${fraction > 0 ? '+' : ''}${text}%`;
}

const pad = (value: number) => (value < 10 ? `0${value}` : `${value}`);

export function formatTime(ms: number): string {
  const date = new Date(ms);
  return [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map(pad)
    .join(':');
}
