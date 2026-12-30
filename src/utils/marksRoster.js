import { compareAdmissionNumbers } from './admissionOrder';

const naturalOrder = new Intl.Collator('en-IN', { numeric: true, sensitivity: 'base' });

export const defaultMarksSort = { key: 'admissionNo', direction: 'desc' };

export const standardKey = value => String(value ?? '').trim().toLowerCase();

export function marksStandardOptions(students) {
  const standards = new Map();
  for (const { currentStandard } of students) {
    const key = standardKey(currentStandard);
    if (key && !standards.has(key)) standards.set(key, String(currentStandard).trim());
  }
  return [...standards].sort(([, a], [, b]) => naturalOrder.compare(a, b));
}

export function getMarksRoster(students, search, standard, { key, direction }) {
  const query = search.trim().toLowerCase();
  const ordered = students.filter(student => (
    (!standard || standardKey(student.currentStandard) === standard) &&
    [student.fullName, student.admissionNo, student.department?.name, student.currentStandard]
      .some(value => String(value ?? '').toLowerCase().includes(query))
  ));
  return ordered.sort((a, b) => {
    if (key === 'admissionNo') return compareAdmissionNumbers(a.admissionNo, b.admissionNo, direction);
    const left = String(a[key] ?? '').trim();
    const right = String(b[key] ?? '').trim();
    if (!left || !right) return Number(!left) - Number(!right);
    return naturalOrder.compare(left, right) * (direction === 'desc' ? -1 : 1);
  });
}
