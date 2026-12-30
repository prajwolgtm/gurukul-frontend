const naturalOrder = new Intl.Collator('en-IN', { numeric: true, sensitivity: 'base' });

export function compareAdmissionNumbers(left, right, direction = 'asc') {
  const a = String(left ?? '').trim();
  const b = String(right ?? '').trim();
  if (!a || !b) return Number(!a) - Number(!b);
  // Match the student directory by sorting N/YYYY records by year, then number.
  const [numberA, yearA] = a.split('/');
  const [numberB, yearB] = b.split('/');
  const comparison = (Number(yearA) || 0) - (Number(yearB) || 0) ||
    naturalOrder.compare(numberA.trim(), numberB.trim()) || naturalOrder.compare(a, b);
  return direction === 'desc' ? -comparison : comparison;
}
