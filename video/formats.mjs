export function formats(value = 'vertical') {
  if (value === 'both') return ['vertical', 'horizontal'];
  if (value === 'vertical' || value === 'horizontal') return [value];
  throw new Error('Use --format=vertical, horizontal ou both.');
}

export function target(format) {
  return format === 'horizontal'
    ? { id: 'WrappedHorizontal', suffix: '-horizontal' }
    : { id: 'Wrapped', suffix: '' };
}
