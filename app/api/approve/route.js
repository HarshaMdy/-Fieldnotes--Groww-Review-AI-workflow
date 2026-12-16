import { createHash, timingSafeEqual } from 'node:crypto';
import { getApprovalConfig } from '../../approval-config';
import { getApprovalPreview } from '../../groww-outputs';
import { callApprovedReportTool } from '../../mcp-approval.mjs';

const fingerprint = (value) => createHash('sha256').update(value).digest();

export async function POST(request) {
  const config = getApprovalConfig();
  if (!config) return Response.json({ status: 'notConfigured' }, { status: 503 });

  const submittedKey = request.headers.get('x-fieldnotes-approval');
  if (!submittedKey || submittedKey.length > 256 || !timingSafeEqual(fingerprint(config.key), fingerprint(submittedKey))) {
    return Response.json({ status: 'invalidKey' }, { status: 401 });
  }

  try {
    const status = await callApprovedReportTool(config, getApprovalPreview());
    return Response.json({ status }, { status: status === 'completed' ? 200 : 502 });
  } catch {
    // The request may have reached n8n before the connection closed.
  }

  return Response.json({ status: 'unknown' }, { status: 502 });
}
