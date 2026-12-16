import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { filterReviews } from './review-csv';
import Papa from 'papaparse';
import themes from '../review_themes.json';
import evidence from '../review_insights.json';
import { dateRange, NUMBER } from './review-format';
import { ratingMetrics } from './review-metrics';

const productActions = {
  'Trading and app performance': 'Measure freezes and chart loading during market hours, then inspect the slowest trading screens.',
  'Fees and deductions': 'Show brokerage and other charges separately before an order and use the same labels on the receipt.',
  'Customer support': 'Let customers attach the affected order to their ticket so Support can see the charge breakdown.',
  'Deposits and withdrawals': 'Show a clear status and expected next update for deposits and withdrawals.',
  'Account access and setup': 'Review where customers abandon account setup and make recovery steps easier to find.',
};

export function savedSelectionId(filters) {
  return `saved-${filters.weeks}-${[...filters.ratings].sort().join('') || 'all'}`;
}

export async function savedGrowwReport(id) {
  const match = /^saved-(0|4|8|10)-(all|[1-5]{1,5})$/.exec(id);
  if (!match) return null;
  const filters = { weeks: Number(match[1]), ratings: match[2] === 'all' ? [] : [...new Set([...match[2]].map(Number))] };
  if (id !== savedSelectionId(filters)) return null;
  const { csv, preview } = await filterGroww(filters);
  if (!preview.count) return null;
  const rows = Papa.parse(csv, { header: true, skipEmptyLines: true }).data;
  const ids = new Set(rows.map((row) => row.review_id));
  const ranked = themes.themes.map((theme) => ({
    name: theme.name, mentions: theme.review_ids.filter((review) => ids.has(review)).length,
  })).filter((theme) => theme.mentions).sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name));
  const top = ranked.slice(0, 3);
  const quotes = evidence.quotes.filter((quote) => ids.has(quote.review_id));
  const quoted = new Set(quotes.map((quote) => quote.review_id));
  const matchingRows = new Set(themes.themes.flatMap((theme) => theme.review_ids));
  for (const row of rows) {
    if (quotes.length >= 3) break;
    const text = row.review_text.trim().match(/^.{35,120}(?=\s|$)/u)?.[0];
    if (text && !/@|\d{5,}|https?:|\b(?:email|phone|account number|contact me)\b/i.test(row.review_text) && matchingRows.has(row.review_id) && !quoted.has(row.review_id)) {
      quoted.add(row.review_id);
      quotes.push({ text, review_id: row.review_id, review_date: row.review_date, rating: Number(row.rating) });
    }
  }
  const happenedInSelection = new Set(evidence.identified_fee_issue.evidence.filter((review) => ids.has(review.review_id)).map((review) => review.review_id));
  const feeEvidence = rows.filter((row) => happenedInSelection.has(row.review_id)
    || (/\bbrokerage\b/i.test(row.review_text) && /\b(?:unclear|unexpected|hidden|why|not shown|not clear|both buy and sell)\b/i.test(row.review_text)));
  const fee = feeEvidence.length >= 2 ? evidence.identified_fee_issue : null;
  const metrics = ratingMetrics(rows.map((row) => ({ date: row.review_date, rating: Number(row.rating) })));
  const latest = metrics.weeks.at(-1);
  const weeklyIds = new Set(rows.filter((row) => !latest || (row.review_date >= latest.first && row.review_date <= latest.last)).map((row) => row.review_id));
  const weeklyThemes = themes.themes.map((theme) => ({ name: theme.name, mentions: theme.review_ids.filter((id) => weeklyIds.has(id)).length }))
    .filter((theme) => theme.mentions).sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name)).slice(0, 3);
  const actions = weeklyThemes.map((theme) => productActions[theme.name]);
  for (const fallback of ['Review the detailed comments behind the most frequent problem.', 'Compare the selection with a wider date range before prioritizing.', 'Check whether recent support questions repeat the same concerns.']) {
    if (actions.length < 3) actions.push(fallback);
  }
  const scope = `${NUMBER.format(weeklyIds.size)} selected public Groww reviews · ${dateRange(latest ?? preview.dates)}`;
  const observation = weeklyThemes.length ? `${weeklyThemes[0].name} received the most mentions this week among reviews matching your filters.` : 'No theme matched the selected reviews this week.';
  const pulse = [scope, '', 'Top themes', ...weeklyThemes.map((theme) => `• ${theme.name} (${theme.mentions} mentions)`),
    ...(weeklyThemes.length ? [] : ['No theme matched the selected reviews.']),
    '', 'Key observation', observation,
    '', 'Three product actions', ...actions.map((action, index) => `${index + 1}. ${action}`)].join('\n');
  return {
    product: 'Groww', analyzed_review_count: preview.count, review_dates: preview.dates, themes: ranked, top_themes: top, quotes,
    selection: filters, rating_metrics: metrics,
    identified_fee_issue: fee, weekly_pulse: { scope, text: pulse, action_ideas: actions, observation, weekly: Boolean(latest), themes: weeklyThemes },
    method: 'The selected reviews are counted against the saved Groww theme assignments.', saved: true,
  };
}

export async function filterGroww(filters) {
  const text = await readFile(path.join(process.cwd(), 'groww_coursework_2000_reviews.csv'), 'utf8');
  return filterReviews(text, filters, { excerpts: false });
}
