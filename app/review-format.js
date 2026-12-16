export const NUMBER = new Intl.NumberFormat('en-IN');
const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function formatDate(date) {
  return DATE.format(new Date(date));
}

export function dateRange(dates) {
  return dates ? `${formatDate(dates.first)} – ${formatDate(dates.last)}` : 'No usable dates found';
}
