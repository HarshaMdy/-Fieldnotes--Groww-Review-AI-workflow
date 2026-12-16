const DAY = 86_400_000;
const iso = (time) => new Date(time).toISOString().slice(0, 10);

export function ratingMetrics(reviews) {
  const dates = reviews.map(({ date }) => date).filter(Boolean).sort();
  const end = dates.at(-1) ? Date.parse(dates.at(-1)) : null;
  const weeks = new Map();
  const counts = [0, 0, 0, 0, 0];
  for (const review of reviews) {
    const rating = typeof review.rating === 'number' && Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5 ? review.rating : null;
    if (rating) counts[rating - 1]++;
    if (!review.date || end === null) continue;
    const offset = Math.floor((end - Date.parse(review.date)) / (7 * DAY));
    const weekEnd = end - offset * 7 * DAY;
    const week = weeks.get(offset) ?? { first: iso(weekEnd - 6 * DAY), last: iso(weekEnd), count: 0, counts: [0, 0, 0, 0, 0] };
    week.count++;
    if (rating) week.counts[rating - 1]++;
    weeks.set(offset, week);
  }
  return { counts, weeks: [...weeks.entries()].sort(([a], [b]) => b - a).map(([, week]) => week) };
}

export function averageRating(counts = []) {
  const total = counts.reduce((a, b) => a + b, 0);
  return total ? (counts.reduce((sum, count, index) => sum + count * (index + 1), 0) / total).toFixed(1) : null;
}
