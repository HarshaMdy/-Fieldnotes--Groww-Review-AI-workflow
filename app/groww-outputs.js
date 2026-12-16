import 'server-only';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import fee from '../fee_explainer.json';
import report from '../review_insights.json';
import { formatDate } from './review-format';

export function readWeeklyPulse() {
  return readFileSync(path.join(process.cwd(), 'weekly_product_pulse.md'), 'utf8').trim();
}

export function getSupportText() {
  return [
    fee.title,
    fee.scope,
    '',
    ...fee.explanation_bullets.map((bullet) => `• ${bullet}`),
    '',
    ...fee.source_links.map((source) => `${source.label} — ${source.url}`),
    `Last checked: ${formatDate(fee.last_checked)}`,
  ].join('\n');
}

export function getApprovalPreview() {
  const weeklyPulse = readWeeklyPulse();
  const plainPulse = weeklyPulse
    .replace(/^#{1,6} +/gm, '')
    .replace(/^> +/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1');

  return {
    notesEntry: {
      date: '2026-12-16',
      top_themes: report.top_themes,
      weekly_pulse: weeklyPulse,
      identified_fee_issue: {
        fee: report.identified_fee_issue.fee,
        question: report.identified_fee_issue.question,
        last_checked: fee.last_checked,
      },
      explanation_bullets: fee.explanation_bullets,
      source_links: fee.source_links.map((source) => source.url),
    },
    emailDraft: {
      subject: 'Weekly Product Pulse + Customer Clarification — Groww',
      body: `${plainPulse}\n\nReusable support explanation\n\n${getSupportText()}`,
    },
  };
}
