import Papa from 'papaparse';

const TEXT = ['review_text', 'review', 'content', 'comment', 'feedback', 'text'];
const DATES = ['review_date', 'date', 'created_at', 'timestamp'];
const RATINGS = ['rating', 'score', 'stars'];
export const REVIEW_WINDOWS = [0, 4, 8, 10];

function calendarDate(value) {
  const day = /^(\d{4}-\d{2}-\d{2})(?:$|[T ])/.exec(value?.trim() ?? '')?.[1];
  const time = day && new Date(`${day}T00:00:00Z`);
  return time && !Number.isNaN(time.getTime()) && time.toISOString().startsWith(day) ? day : '';
}

export function readFilters(weeksInput, ratingInput) {
  const weeks = REVIEW_WINDOWS.find((value) => String(value) === weeksInput);
  if (weeks === undefined || !/^(?:[1-5](?:,[1-5])*)?$/.test(ratingInput ?? '')) throw new Error('Choose a valid date range and rating.');
  return { weeks, ratings: [...new Set((ratingInput || '').split(',').filter(Boolean).map(Number))] };
}

export function filterReviews(text, { weeks, ratings }, { excerpts = true } = {}) {
  const parsed = Papa.parse(text, { header: true, skipEmptyLines: 'greedy', transformHeader: (name) => name.trim().toLowerCase().replace(/[ -]+/g, '_') });
  const fields = parsed.meta.fields ?? [];
  const column = (names) => names.find((name) => fields.includes(name));
  const textColumn = column(TEXT);
  if (!textColumn) throw new Error('Add a review text column, such as review_text, review, or comment.');
  if (parsed.errors.some(({ type }) => type === 'Quotes' || type === 'FieldMismatch')) {
    throw new Error('Some rows do not line up with the columns. Export the spreadsheet as CSV and try again.');
  }
  const dateColumn = column(DATES);
  const ratingColumn = column(RATINGS);
  const reviews = parsed.data.filter((row) => row[textColumn]?.trim()).map((row) => ({
    row, date: calendarDate(row[dateColumn]), rating: /^[1-5](?:\.0+)?$/.test(row[ratingColumn]?.trim() ?? '') ? Number(row[ratingColumn]) : null,
  }));
  if (!reviews.length) throw new Error('This file has no written reviews.');
  const days = reviews.map((review) => review.date).filter(Boolean).sort();
  const newest = days.at(-1);
  if (weeks && !newest) throw new Error('These reviews have no usable dates. Choose All dates to analyze them.');
  const start = weeks ? new Date(`${newest}T00:00:00Z`) : null;
  if (start) start.setUTCDate(start.getUTCDate() - weeks * 7 + 1);
  const first = start?.toISOString().slice(0, 10);
  const selected = reviews.filter(({ date, rating }) => (!first || date >= first) && (!ratings.length || ratings.includes(rating)));
  const filteredDays = selected.map((review) => review.date).filter(Boolean).sort();
  const countByRating = [1, 2, 3, 4, 5].map((rating) => selected.filter((item) => item.rating === rating).length);
  return {
    csv: Papa.unparse({ fields, data: selected.map(({ row }) => row) }),
    preview: {
      count: selected.length, total: reviews.length, dated: filteredDays.length, rated: countByRating.reduce((a, b) => a + b, 0), countByRating,
      dates: filteredDays.length ? { first: filteredDays[0], last: filteredDays.at(-1) } : null,
      samples: excerpts ? selected.slice(0, 3).map(({ row }) => row[textColumn].trim()) : [],
    },
  };
}
