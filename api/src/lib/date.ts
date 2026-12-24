const UK_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function toUkYearMonth(dateInput: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
    ? new Date(`${dateInput}T12:00:00Z`)
    : new Date(dateInput);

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

