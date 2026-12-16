import { createHmac } from 'node:crypto';
import { mkdir, open, unlink } from 'node:fs/promises';
import path from 'node:path';
import { readWeeklyPulse } from '../../groww-outputs';
import insights from '../../../review_insights.json';
import officialFee from '../../../fee_explainer.json';
import { emailSettings, formatReportEmail } from '../../report-email';
import { localUploads, resolveReport, workerFetch, workerSettings } from '../../report-source';
import { dateRange, formatDate, NUMBER } from '../../review-format';
import { averageRating } from '../../review-metrics';

export const runtime = 'nodejs';

export async function POST(request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  const local = process.env.NODE_ENV === 'development' && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host ?? '');
  if (!host || origin !== `${local ? 'http' : 'https'}://${host}`) return new Response(null, { status: 403 });
  const length = Number(request.headers.get('content-length'));
  if (!length || length > 2048) return new Response(null, { status: 413 });
  const config = emailSettings();
  if (!config) return Response.json({ message: 'Email delivery is not connected yet.' }, { status: 503 });

  let payload;
  try { payload = await request.json(); } catch { return new Response(null, { status: 400 }); }
  const { id, name, email, consent } = payload ?? {};
  if (typeof id !== 'string' || typeof name !== 'string' || !name.trim() || name.length > 80 || /[\r\n]/.test(name) || typeof email !== 'string' || email.length > 254 || !/^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email) || consent !== true) {
    return Response.json({ message: 'Enter your name and email, then confirm you want the report.' }, { status: 400 });
  }

  const worker = workerSettings();
  // Public delivery requires a persistent worker receipt so reruns cannot create duplicate messages.
  if (!local && !worker) return Response.json({ message: 'The report worker is not connected.' }, { status: 503 });
  const report = id === 'groww' ? insights : await resolveReport(id);
  if (!report || (id !== 'groww' && !report.weekly_pulse?.text)) return Response.json({ message: 'Finish the report before requesting email.' }, { status: 404 });

  const pulse = id === 'groww' ? readWeeklyPulse().replace(/^#{1,6} +/gm, '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1') : report.weekly_pulse.text;
  const fee = id === 'groww' || report.saved ? { bullets: report.saved && !report.identified_fee_issue ? ['This selection did not identify recurring brokerage confusion. The following is Groww’s published brokerage reference.', ...officialFee.explanation_bullets] : officialFee.explanation_bullets, sources: officialFee.source_links, lastChecked: formatDate(officialFee.last_checked) }
    : { bullets: report.identified_fee_issue ? [report.identified_fee_issue.question, 'Verify the answer with the product’s official sources before sharing a fee explanation.'] : ['No recurring fee question was identified.'] };
  const title = `${id === 'groww' ? 'Groww' : report.product} review report`;
  const message = formatReportEmail({ name: name.trim(), email, title, pulse,
    scope: `${NUMBER.format(report.analyzed_review_count ?? report.review_count)} reviews · ${dateRange(report.review_dates)}`,
    average: averageRating(report.rating_metrics?.weeks?.at(-1)?.counts),
    quotes: (report.quotes ?? []).map((quote) => quote.text),
    insights: report.top_themes.map((theme) => `${theme.name} (${theme.mentions} mentions)`), fee });

  let localReceipt;
  const prepared = id === 'groww' || report.saved;
  const preparedRecipient = prepared ? createHmac('sha256', worker?.key ?? config.secret)
    .update(`${id}:${email.toLowerCase()}`).digest('hex') : null;
  const receiptPath = prepared && worker
    ? `/prepared-email/${preparedRecipient}`
    : `/jobs/${id}/email`;
  try {
    if (worker) {
      const reserved = await workerFetch(worker, receiptPath, { method: 'POST' });
      if (reserved.status === 429) return Response.json({ message: 'Today’s email allowance has been reached.' }, { status: 429 });
      if (!reserved.ok) return Response.json({ message: 'This report already has an email request or is no longer available.' }, { status: 409 });
    } else {
      // A prepared report can go to different inboxes, once to each local inbox.
      if (prepared) await mkdir(localUploads, { recursive: true });
      localReceipt = path.join(localUploads, prepared ? `${preparedRecipient}-email-request` : `${id}/email-request`);
      const handle = await open(localReceipt, 'wx');
      await handle.close();
    }
  } catch {
    return Response.json({ message: 'There is already an email request for this report.' }, { status: 409 });
  }

  try {
    const response = await fetch(config.url, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Fieldnotes-Email': config.secret },
      body: JSON.stringify(message), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15_000),
    });
    const result = await response.json().catch(() => null);
    if (response.ok && result?.status === 'sent') return Response.json({ status: 'sent' });
    if ([401, 403, 404].includes(response.status)) {
      if (localReceipt) await unlink(localReceipt).catch(() => {});
      else await workerFetch(worker, receiptPath, { method: 'DELETE' }).catch(() => {});
      return Response.json({ message: 'The email workflow is not available. Check its connection before retrying.' }, { status: 502 });
    }
  } catch {
    // An interrupted response might follow a successful delivery; retain the receipt.
  }
  return Response.json({ message: 'Email delivery could not be confirmed. Check your inbox and the n8n run before retrying.' }, { status: 502 });
}
