import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { workerFetch, workerSettings, uploadJobId } from '../../report-source';
import { filterReviews, readFilters } from '../../review-csv';

export const runtime = 'nodejs';
const root = path.join(process.cwd(), '.runtime', 'uploaded-reviews');
const maxBytes = 4 * 1024 * 1024;
const jobs = globalThis.fieldnotesLocalJobs ??= new Map();

function localHost(request) {
  const host = request.headers.get('host') ?? '';
  return process.env.NODE_ENV === 'development' && /^(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/.test(host) ? host : null;
}

export async function POST(request) {
  const host = localHost(request);
  const worker = workerSettings();
  if (!host && !worker) return Response.json({ message: 'Hosted upload analysis is not connected.' }, { status: 404 });
  const origin = host ? `http://${host}` : `https://${request.headers.get('host')}`;
  if (request.headers.get('origin') !== origin) return new Response(null, { status: 403 });
  const length = Number(request.headers.get('content-length'));
  if (length <= 0 || length > maxBytes + 16 * 1024) {
    return Response.json({ message: 'Choose a CSV no larger than 4 MB.' }, { status: 413 });
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ message: 'The CSV upload could not be read.' }, { status: 400 });
  }
  const file = form.get('file');
  const product = String(form.get('product') ?? '').trim();
  const validFile = file instanceof File && file.name.toLowerCase().endsWith('.csv') && file.size && file.size <= maxBytes;
  if (!product || product.length > 100 || !validFile) {
    return Response.json({ message: 'Enter a product name and select a CSV no larger than 4 MB.' }, { status: 400 });
  }
  let selected, filters;
  try {
    filters = readFilters(form.get('weeks') ?? '0', form.get('ratings') ?? '');
    selected = filterReviews(await file.text(), filters, { excerpts: false });
    if (!selected.preview.count) throw new Error('No reviews match these filters. Try a wider selection.');
  } catch (error) {
    return Response.json({ message: error.message }, { status: 400 });
  }
  if (worker) {
    try {
      const result = await workerFetch(worker, '/jobs', {
        method: 'POST', headers: { 'Content-Type': 'text/csv', 'X-Fieldnotes-Product': encodeURIComponent(product), 'X-Fieldnotes-Selection': JSON.stringify(filters) },
        body: selected.csv,
      });
      return Response.json(await result.json(), { status: result.status });
    } catch { return Response.json({ message: 'The analysis worker could not be reached.' }, { status: 502 }); }
  }
  // Reserve the local worker before awaiting file writes, so simultaneous clicks cannot start two jobs.
  if (Array.from(jobs.values()).some((job) => job.state === 'running')) {
    return Response.json({ message: 'An upload is already being analyzed. Wait for it to finish before starting another.' }, { status: 409 });
  }
  const id = randomUUID();
  const job = { state: 'running', progress: 'Reading your CSV…' };
  jobs.set(id, job);
  const folder = path.join(root, id);
  const input = path.join(folder, 'reviews.csv');
  const output = path.join(folder, 'insights.json');

  try {
    await mkdir(folder, { recursive: true });
    await writeFile(input, selected.csv, 'utf8');
    const portable = path.join(process.cwd(), '.runtime', 'python', 'python.exe');
    const python = process.env.FIELDNOTES_PYTHON || (existsSync(portable) ? portable : process.platform === 'win32' ? 'python' : 'python3');
    const child = spawn(python, ['-B', '-u', 'analyze_uploaded_reviews.py', input, `--product=${product}`, '--selection', JSON.stringify(filters), '--output', output], {
      cwd: process.cwd(), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    });
    createInterface({ input: child.stdout }).on('line', (line) => {
      if (/^(Review batch \d+ of \d+|Combining themes and fee signals|Groq asked us to wait)/.test(line)) job.progress = line;
    });
    let details = '';
    child.stderr.on('data', (chunk) => { details = (details + chunk.toString()).slice(-2000); });
    child.once('error', () => { job.state = 'failed'; job.message = 'The local Python program could not start.'; });
    child.once('close', (code) => {
      if (code === 0) job.state = 'complete';
      else if (job.state !== 'failed') {
        job.state = 'failed';
        job.message = details.match(/Could not analyze reviews: (Groq[^\r\n]*|Could not reach Groq[^\r\n]*)/)?.[1]
          ?? 'The analysis stopped. Check the CSV and try again.';
      }
    });
    return Response.json({ id }, { status: 202 });
  } catch {
    jobs.delete(id);
    return Response.json({ message: 'The local analysis could not be started.' }, { status: 500 });
  }
}

export async function GET(request) {
  const worker = workerSettings();
  if (!localHost(request) && !worker) return new Response(null, { status: 404 });
  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!uploadJobId.test(id)) return new Response(null, { status: 404 });
  if (worker) {
    try {
      const result = await workerFetch(worker, `/jobs/${id}`);
      return Response.json(await result.json(), { status: result.status, headers: { 'Cache-Control': 'no-store' } });
    } catch { return Response.json({ message: 'The analysis worker could not be reached.' }, { status: 502 }); }
  }
  const job = jobs.get(id);
  if (job && job.state !== 'complete') return Response.json(job, { headers: { 'Cache-Control': 'no-store' } });
  try {
    const report = JSON.parse(await readFile(path.join(root, id, 'insights.json'), 'utf8'));
    return Response.json({ state: 'complete', report }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ message: 'This analysis is no longer available.' }, { status: 404 });
  }
}
