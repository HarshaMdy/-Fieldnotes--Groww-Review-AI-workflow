import 'server-only';

export function getApprovalConfig() {
  const key = process.env.FIELDNOTES_APPROVAL_KEY?.trim();
  const address = process.env.FIELDNOTES_N8N_WEBHOOK_URL?.trim();
  if (!address || !key || key.length < 24) return null;

  try {
    const url = new URL(address);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return null;
    if (!/^\/webhook(?:-test)?\/fieldnotes-approve-groww\/?$/.test(url.pathname)) return null;
    return { key, url };
  } catch {
    return null;
  }
}
