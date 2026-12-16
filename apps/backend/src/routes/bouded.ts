export const bounded = (
  value: number | undefined,
  min: number,
  max: number,
  fallback: number,
): number =>
  value === undefined || !Number.isFinite(value)
    ? fallback
    : Math.min(max, Math.max(min, value));