import Link from 'next/link';
import WorkflowSteps from './workflow-steps';
import { dateRange, formatDate, NUMBER } from './review-format';
import officialFee from '../fee_explainer.json';
import CopyText from './copy-text';
import { getSupportText } from './groww-outputs';
import { averageRating } from './review-metrics';

function WeeklyRatings({ metrics }) {
  if (!metrics?.weeks?.length) return <p className="form-hint">Weekly ratings need dated reviews.</p>;
  return <div className="data-scroll"><table className="weekly-ratings">
    <caption>Reviews by week and star rating</caption>
    <thead><tr><th scope="col">Week ending</th><th scope="col">Reviews</th>{[1, 2, 3, 4, 5].map((rank) => <th scope="col" key={rank}>{rank} ★</th>)}<th scope="col">Average</th></tr></thead>
    <tbody>{metrics.weeks.map((week) => <tr key={week.last}><th scope="row">{formatDate(week.last)}</th><td>{NUMBER.format(week.count)}</td>{week.counts.map((count, index) => <td key={index}>{NUMBER.format(count)}</td>)}<td>{averageRating(week.counts) ?? '—'}</td></tr>)}</tbody>
  </table></div>;
}

export default function SelectedReport({ id, report, stage }) {
  const pulse = stage === 'Pulse';
  const query = `?report=${encodeURIComponent(id)}`;
  const highest = report?.themes[0]?.mentions || 1;
  const latest = report?.rating_metrics?.weeks?.at(-1);
  const average = averageRating(latest?.counts);
  const windowLabel = report?.selection?.weeks ? `${report.selection.weeks} weeks` : 'All available dates';
  const ratingLabel = report?.selection?.ratings?.length ? `${[...report.selection.ratings].sort().join(', ')} stars` : 'All ratings';
  return <main className="wrap main">
    <WorkflowSteps active={stage} reportId={id} />
    <section className="insights-intro">
      <p className="eyebrow"><span /> {report?.saved ? 'SAVED GROWW ANALYSIS' : 'REVIEW REPORT'}</p>
      <h1>{pulse ? 'Your product pulse' : 'What users are'} <em>{pulse ? 'is ready.' : 'saying.'}</em></h1>
      {report && <p>{report.product} · {NUMBER.format(report.analyzed_review_count)} selected reviews · {dateRange(report.review_dates)}</p>}
    </section>
    {!report ? <p>This report is unavailable. Return to Load to choose reviews.</p> : <>
      <dl className="report-filters" aria-label="Review selection">
        <div><dt>Review window</dt><dd>{windowLabel}</dd></div>
        <div><dt>Ratings included</dt><dd>{ratingLabel}</dd></div>
        <div><dt>Latest week average</dt><dd>{average ? `${average} / 5` : '—'}</dd>{latest && <small>Week ending {formatDate(latest.last)}</small>}</div>
      </dl>
      {pulse ? <div className="pulse-grid">
        <article className="card report-review">
          <p className="eyebrow"><span /> INTERNAL PRODUCT NOTE</p>
          <h2>{report.weekly_pulse?.weekly === false ? 'Product pulse' : 'Weekly product pulse'}</h2>
          <p className="form-hint">{report.weekly_pulse?.scope}</p>
          {report.weekly_pulse?.observation ? <>
            {report.weekly_pulse.themes?.length > 0 && <><h3>What users brought up</h3><ul className="theme-list">{report.weekly_pulse.themes.map((theme) => <li key={theme.name}><span>{theme.name}</span><strong>{theme.mentions}</strong></li>)}</ul></>}
            <h3>Key observation</h3><p>{report.weekly_pulse.observation}</p>
            <h3>Three product actions</h3><ol className="action-list">{report.weekly_pulse.action_ideas.map((action) => <li key={action}>{action}</li>)}</ol>
          </> : <pre className="approval-content">{report.weekly_pulse?.text}</pre>}
        </article>
        <section className="card support-card"><h2>Fee clarification</h2>
          <p>{report.identified_fee_issue?.question ?? 'No recurring fee question was identified in this selection.'}</p>
          {report.saved ? <>
            {!report.identified_fee_issue && <p className="form-hint">Groww brokerage reference for Support.</p>}
            <ul className="support-bullets">{officialFee.explanation_bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>
            <ul>{officialFee.source_links.map((source) => <li key={source.url}><a href={source.url}>{source.label}</a></li>)}</ul>
            <p className="form-hint">Last checked: {formatDate(officialFee.last_checked)}</p>
            <CopyText text={getSupportText()} label="Copy fee explanation" successMessage="Fee explanation copied." />
          </> : report.identified_fee_issue && <p className="form-hint">Verify the fee rules with the product’s official sources before giving customers an explanation.</p>}
        </section>
      </div> : <><div className="insights-grid">
        <section className="card"><h2>Most mentioned themes</h2>
          {report.themes.length ? <ol className="theme-chart">{report.themes.map((theme) => <li key={theme.name}>
            <div className="theme-chart-label"><span>{theme.name}</span><strong>{NUMBER.format(theme.mentions)}</strong></div>
            <div className="theme-track" aria-hidden="true"><div className="top-theme-bar" style={{ width: `${theme.mentions / highest * 100}%` }} /></div>
          </li>)}</ol> : <p>No theme matched these reviews.</p>}
          <p className="form-hint">{report.method}</p>
        </section>
        <section className="card fee-card"><h2>Voices of users</h2>
          <p>{report.identified_fee_issue?.question ?? 'No recurring fee question was identified in this selection.'}</p>
          {report.quotes.length > 0 && <ul className="sample-list">{report.quotes.map((quote) => <li key={quote.review_id}>“{quote.text}” <small className="quote-meta">{quote.review_date && `${formatDate(quote.review_date)} · `}{quote.rating ? `${quote.rating}/5` : 'Unrated'}</small></li>)}</ul>}
        </section>
      </div><section className="card weekly-card" aria-label="Weekly breakdown"><WeeklyRatings metrics={report.rating_metrics} /></section></>}
    </>}
    <div className="workflow-actions">
      <Link className="back-link" href={pulse && report ? `/insights${query}` : '/load'}>← {pulse && report ? 'Back to insights' : 'Back to review sources'}</Link>
      {report && <Link className="primary" href={`${pulse ? '/approve' : '/pulse'}${query}`}>{pulse ? 'Review and approve' : 'View weekly pulse'} <span aria-hidden="true">→</span></Link>}
    </div>
  </main>;
}
