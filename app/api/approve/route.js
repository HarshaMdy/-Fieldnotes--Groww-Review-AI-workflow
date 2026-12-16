import { createHash, timingSafeEqual } from 'node:crypto';
import { getApprovalConfig } from '../../approval-config';
import { getApprovalPreview } from '../../groww-outputs';

const fingerprint = (value) => createHash('sha256').update(value).digest();

export async function POST(request) {
  const config = getApprovalConfig();
  if (!config) return Response.json({ status: 'notConfigured' }, { status: 503 });

  const submittedKey = request.headers.get('x-fieldnotes-approval');
  if (!submittedKey || submittedKey.length > 256 || !timingSafeEqual(fingerprint(config.key), fingerprint(submittedKey))) {
    return Response.json({ status: 'invalidKey' }, { status: 401 });
  }

  try {
    const { notesEntry, emailDraft } = getApprovalPreview();
    const notesText = `\n\nFieldnotes | Groww weekly notes\n${JSON.stringify(notesEntry, null, 2)}\n`;
    const response = await fetch(config.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Fieldnotes-Approval': config.key },
      body: JSON.stringify({ notesEntry, notesText, emailDraft }),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    });
    if ([401, 403, 404].includes(response.status)) {
      return Response.json({ status: 'webhookUnavailable' }, { status: 502 });
    }
    const result = await response.json();
    if (response.ok && result.status === 'completed') return Response.json({ status: 'completed' });
    if (!response.ok && ['notesFailed', 'draftFailed'].includes(result.status)) {
      return Response.json({ status: result.status }, { status: 502 });
    }
  } catch {
    // The request may have reached n8n before the connection closed.
  }

  return Response.json({ status: 'unknown' }, { status: 502 });
}
