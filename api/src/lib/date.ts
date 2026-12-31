
const UK_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);
  return !value.startsWith('0000-') && !Number.isNaN(date.getTime())
    && date.toISOString().slice(0, 10) === value;
}

export function toUkYearMonth(dateInput: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    if (!isValidCalendarDate(dateInput)) {
      throw new Error('Invalid transaction date.');
    }
    return dateInput.slice(0, 7);
  }

  const date = new Date(dateInput);

  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid transaction date.');
  }

  const parts = UK_FORMATTER.formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;

  if (!year || !month) {
    throw new Error('Could not derive UK year-month.');
  }

  return `${year}-${month}`;
}
