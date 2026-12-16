import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { savedGrowwReport } from './groww-filters';

export const uploadJobId = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export const localUploads = path.join(process.cwd(), '.runtime', 'uploaded-reviews');

export function workerSettings() {
  const key = process.env.FIELDNOTES_WORKER_TOKEN?.trim();
  try {
    const base = new URL(process.env.FIELDNOTES_WORKER_URL);
    const loopback = process.env.NODE_ENV === 'development' && ['localhost', '127.0.0.1'].includes(base.hostname);
    if (!key || key.length < 24 || (base.protocol !== 'https:' && !(loopback && base.protocol === 'http:')) || base.username || base.password || base.search || base.hash) return null;
    return { base, key };
  } catch { return null; }
}

export function workerFetch(config, endpoint, options = {}) {
  return fetch(new URL(endpoint, config.base), {
    ...options, headers: { ...options.headers, Authorization: `Bearer ${config.key}` },
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8_000),
  });
}

export async function uploadedReport(id) {
  if (!uploadJobId.test(id)) return null;
  try {
    const worker = workerSettings();
    if (worker) {
      const result = await workerFetch(worker, `/jobs/${id}`);
      if (!result.ok) return null;
      const job = await result.json();
      return job.state === 'complete' ? job.report : null;
    }
    if (process.env.NODE_ENV !== 'development') return null;
    return JSON.parse(await readFile(path.join(localUploads, id, 'insights.json'), 'utf8'));
  } catch { return null; }
}

export function resolveReport(id) {
  return id.startsWith('saved-') ? savedGrowwReport(id) : uploadedReport(id);
}
