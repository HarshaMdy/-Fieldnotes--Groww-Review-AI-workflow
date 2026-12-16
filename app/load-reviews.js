'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { dateRange, NUMBER } from './review-format';
import WorkflowSteps from './workflow-steps';
import UploadAnalysis from './upload-analysis';
import { filterReviews, REVIEW_WINDOWS } from './review-csv';

function savedLink({ weeks, ratings }) {
  return `/insights?report=saved-${weeks}-${[...ratings].sort().join('') || 'all'}`;
}

const MAX_BYTES = 4 * 1024 * 1024;
export default function LoadReviews({ example, initialSource = 'example', localAnalysis = false }) {
  const [source, setSource] = useState(initialSource);
  const [product, setProduct] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [weeks, setWeeks] = useState(0);
  const [ratings, setRatings] = useState([]);
  const panel = useRef(null);

  function selectSource(value) {
    setSource(value);
    setFile(null);
    setPreview(null);
    setError('');
  }

  function changeFilter(set, value) {
    set(value);
    setPreview(null);
    setError('');
  }

  async function previewSource(event) {
    event.preventDefault();
    setError('');
    setPreview(null);
    if (source === 'upload' && (!product.trim() || !file)) {
      setError('Enter a product name and choose a CSV file.');
      return;
    }

    setBusy(true);
    try {
      const filters = { weeks, ratings };
      let result;
      if (source === 'example') {
        const params = new URLSearchParams({ weeks: String(weeks), ratings: ratings.join(',') });
        const response = await fetch(`/api/groww-preview?${params}`);
        result = await response.json();
        if (!response.ok) throw new Error(result.message);
      } else {
        if (!file.name.toLowerCase().endsWith('.csv') || file.size > MAX_BYTES) throw new Error('Choose a CSV up to 4 MB.');
        result = filterReviews(await file.text(), filters).preview;
      }
      setPreview({ ...result, filters, groww: source === 'example', name: source === 'example' ? 'Groww' : product.trim() });
      panel.current?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The file could not be opened.');
    } finally {
      setBusy(false);
    }
  }

  const fileSize = file ? `${NUMBER.format(Math.max(1, Math.round(file.size / 1024)))} KB` : '';

  return (
      <main className="wrap main">
        <WorkflowSteps active="Load" />

        <section className="intro" aria-labelledby="page-title">
          <div className="intro-copy">
            <p className="eyebrow"><span /> REVIEW WORKSPACE</p>
            <h1 id="page-title">Start with <em>the reviews.</em></h1>
            <p>Use the Groww example or bring your own customer feedback. Preview your reviews before turning them into a weekly product pulse.</p>
          </div>
          <aside className="example" aria-label="Groww example summary">
            <div className="example-tag"><span /> INCLUDED DATASET</div>
            <strong>{NUMBER.format(example.count)}</strong>
            <p>Public Groww reviews</p>
            <div className="example-divider" />
            <div className="example-dates"><span>REVIEW PERIOD</span>{dateRange(example.dates)}</div>
          </aside>
        </section>

        <div className="workspace">
          <form className="card" onSubmit={previewSource}>
            <fieldset disabled={busy}>
              <legend>Choose a review source</legend>
              <div className="source-options">
                <label className="source-option">
                  <input type="radio" name="source" checked={source === 'example'} onChange={() => selectSource('example')} />
                  <span><strong>Groww analysis</strong><small>Filter the saved analysis of 2,000 public reviews.</small></span>
                </label>
                <label className="source-option">
                  <input type="radio" name="source" checked={source === 'upload'} onChange={() => selectSource('upload')} />
                  <span><strong>Upload your own CSV</strong><small>Use review text from a product you choose.</small></span>
                </label>
              </div>
              {source === 'upload' && <div className="upload-fields">
                <label htmlFor="product">Product name</label>
                <input id="product" value={product} onChange={(event) => { setProduct(event.target.value); setPreview(null); setError(''); }} maxLength={100} placeholder="e.g. Groww" />
                <label htmlFor="reviews-file">Reviews CSV <span>· Up to 4 MB</span></label>
                <input id="reviews-file" type="file" accept=".csv,text/csv" onChange={(event) => { setFile(event.target.files[0] ?? null); setPreview(null); setError(''); }} />
                {file && <p className="file-meta">{file.name} · {fileSize}</p>}
                <p className="form-hint">Include a review text column. For date and rating previews, add <code>review_date</code> (YYYY-MM-DD) and <code>rating</code> (1–5).</p>
              </div>}
              <div className="review-filters">
                <div role="group" aria-labelledby="window-label">
                  <h3 id="window-label">Review window</h3>
                  <div className="filter-options">{REVIEW_WINDOWS.map((value) => <button className="filter-chip" key={value} type="button" aria-pressed={weeks === value} onClick={() => changeFilter(setWeeks, value)}>{value ? `${value} weeks` : 'All dates'}</button>)}</div>
                  <p className="form-hint">Counts back from the latest dated review in the dataset.</p>
                </div>
                <div role="group" aria-labelledby="rating-label">
                  <h3 id="rating-label">Star ratings</h3>
                  <div className="filter-options">
                    <button className="filter-chip" type="button" aria-pressed={!ratings.length} onClick={() => changeFilter(setRatings, [])}>All ratings</button>
                    {[1, 2, 3, 4, 5].map((value) => <button className="filter-chip" key={value} type="button" aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`} aria-pressed={ratings.includes(value)} onClick={() => changeFilter(setRatings, ratings.includes(value) ? ratings.filter((item) => item !== value) : [...ratings, value])}>{value} ★</button>)}
                  </div>
                  <p className="form-hint">Select 1–2 stars to focus on dissatisfied reviewers, or 4–5 to see what works well.</p>
                </div>
              </div>
              {error && <p className="error" role="alert">{error}</p>}
              <button className="primary" type="submit">{busy ? 'Reading your CSV…' : 'Preview reviews'} <span aria-hidden="true">→</span></button>
            </fieldset>
          </form>

          <section className="card preview" aria-labelledby="preview-title" ref={panel} tabIndex={-1}>
            <p className="eyebrow"><span /> DATA PREVIEW</p>
            <h2 id="preview-title">{preview ? preview.name : 'What’s in your dataset?'}</h2>
            {preview ? <div aria-live="polite">
              <dl className="preview-stats"><div><dt>Reviews selected</dt><dd>{NUMBER.format(preview.count)}</dd></div><div><dt>Available in dataset</dt><dd>{NUMBER.format(preview.total)}</dd></div></dl>
              {preview.count > 0 ? <>
                <p className="range">{dateRange(preview.dates)}</p>
                <ul className="rating-counts" aria-label="Ratings in the selected reviews">{preview.countByRating.map((count, index) => <li key={index}><span>{index + 1} ★</span><strong>{NUMBER.format(count)}</strong></li>)}</ul>
                {preview.samples.length > 0 && <ul className="sample-list">{preview.samples.map((sample, index) => <li key={index}>{sample.length > 200 ? `${sample.slice(0, 200)}…` : sample}</li>)}</ul>}
                {preview.groww && <Link className="primary" href={savedLink(preview.filters)}>Run analysis <span aria-hidden="true">→</span></Link>}
                {!preview.groww && localAnalysis && <UploadAnalysis product={preview.name} file={file} filters={preview.filters} />}
              </> : <p className="form-hint">No reviews match. Try a longer window or include more ratings.</p>}
            </div> : <>
              <p className="preview-intro">Choose a source to see its review count and date coverage.</p>
              <div className="preview-placeholder" aria-hidden="true"><i /><i /><i /></div>
            </>}
          </section>
        </div>
      </main>
  );
}
