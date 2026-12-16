'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function UploadAnalysis({ product, file, filters }) {
  const router = useRouter();
  const [jobId, setJobId] = useState('');
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');

  async function start() {
    setStatus('starting');
    setError('');
    try {
      const form = new FormData();
      form.set('file', file);
      form.set('product', product);
      form.set('weeks', String(filters.weeks));
      form.set('ratings', filters.ratings.join(','));
      const response = await fetch('/api/review-analysis', { method: 'POST', body: form });
      const reply = await response.json();
      if (!response.ok) throw new Error(reply.message);
      setJobId(reply.id);
      setProgress('Reading your CSV…');
      setStatus('running');
    } catch (err) {
      setError(err.message || 'Unable to start this analysis.');
      setStatus('failed');
    }
  }

  useEffect(() => {
    if (!jobId || status !== 'running') return;
    let cancelled = false;
    let timer;
    async function poll() {
      try {
        const response = await fetch(`/api/review-analysis?id=${encodeURIComponent(jobId)}`, { cache: 'no-store' });
        const reply = await response.json();
        if (cancelled) return;
        if (!response.ok || reply.state === 'failed') throw new Error(reply.message);
        if (reply.state === 'complete') {
          setStatus('complete');
          router.push(`/insights?report=${jobId}`);
        } else {
          setProgress(reply.progress);
          timer = setTimeout(poll, 2000);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Could not check the analysis.');
          setStatus('failed');
        }
      }
    }
    poll();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [jobId, status, router]);

  return <div className="upload-result">
    <p className="form-hint">Analyze sends review text to Groq. Use reviews you have permission to share.</p>
    <button className="primary" type="button" onClick={start} disabled={['starting', 'running', 'complete'].includes(status)}>Run analysis</button>
    {['starting', 'running'].includes(status) && <p role="status" className="form-hint">{progress || 'Starting analysis…'}</p>}
    {error && <p className="error" role="alert">{error}</p>}
  </div>;
}
