const indiaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
});

export const todayInIndia = () => indiaDate.format(new Date());
export const asDate = value => new Date(value + 'T00:00:00Z');
export const dateKey = value => value.toISOString().slice(0, 10);
export const isSunday = value => asDate(value).getUTCDay() === 0;

export function addDays(value, step) {
  const date = asDate(value);
  date.setUTCDate(date.getUTCDate() + step);
  return dateKey(date);
}

export function addMonths(value, step) {
  const date = asDate(value + '-01');
  date.setUTCMonth(date.getUTCMonth() + step);
  return dateKey(date).slice(0, 7);
}

export function monthGrid(month) {
  const first = asDate(month + '-01');
  const offset = first.getUTCDay();
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  return Array.from({ length: Math.ceil((offset + last.getUTCDate()) / 7) * 7 }, (_, index) => {
    const day = index - offset + 1;
    return day >= 1 && day <= last.getUTCDate() ? month + '-' + String(day).padStart(2, '0') : '';
  });
}
