import Link from 'next/link';
import report from '../../review_insights.json';
import themeData from '../../review_themes.json';
import { dateRange, formatDate, NUMBER } from '../review-format';
import WorkflowSteps from '../workflow-steps';
import SelectedReport from '../selected-report';
import { resolveReport } from '../report-source';

export const metadata = { title: 'Groww review insights | Fieldnotes' };

export default async function InsightsPage({ searchParams }) {
  const { report: id } = await searchParams;
  if (typeof id === 'string') return <SelectedReport id={id} report={await resolveReport(id)} stage="Insights" />;
  const { identified_fee_issue: fee, quotes } = report;
  const themes = themeData.themes;
  const maxMentions = themes[0].mentions;

  return <main className="wrap main">
    <WorkflowSteps active="Insights" />

    <section className="insights-intro" aria-labelledby="insights-title">
      <p className="eyebrow"><span /> GROWW EXAMPLE</p>
      <h1 id="insights-title">What the reviews <em>say.</em></h1>
      <p>{NUMBER.format(report.review_count)} public Groww reviews <span aria-hidden="true">·</span> {dateRange(report.review_dates)}</p>
    </section>

    <div className="insights-grid">
      <section className="card" aria-labelledby="themes-title">
        <h2 id="themes-title">Themes by mentions</h2>
        <ol className="theme-chart">
          {themes.map((theme, index) => <li key={theme.name}>
            <div className="theme-chart-label"><span>{theme.name}</span><strong>{NUMBER.format(theme.mentions)}</strong></div>
            <div className="theme-track" aria-hidden="true"><div className={index < 3 ? 'top-theme-bar' : ''} style={{ width: `${theme.mentions / maxMentions * 100}%` }} /></div>
          </li>)}
        </ol>
        <p className="form-hint">{NUMBER.format(themeData.matched_review_count)} reviews matched at least one topic by keywords. One review can mention several themes. The counts include praise as well as complaints.</p>
      </section>

      <section className="card fee-card" aria-labelledby="fee-title">
        <p className="eyebrow"><span /> RECURRING FEE QUESTION</p>
        <h2 id="fee-title">{fee.fee}</h2>
        <p className="fee-question">{fee.question}</p>
        <p className="fee-observation">{fee.observation}</p>
        <details className="fee-details">
          <summary>See {fee.evidence.length} review examples</summary>
          <p className="form-hint">These examples were selected by reading reviews to understand the question.</p>
          <ul className="evidence-list">{fee.evidence.map((item) => <li key={item.review_id}>
            <span>{formatDate(item.review_date)} · <code>{item.review_id.slice(0, 8)}</code></span>
            {item.observation}
          </li>)}</ul>
        </details>
      </section>
    </div>

    <section className="quotes-section" aria-labelledby="quotes-title">
      <h2 id="quotes-title">In customers’ words</h2>
      <div className="quote-grid">{quotes.map((quote) => <figure className="card quote" key={quote.review_id}>
        <blockquote>“{quote.text}”</blockquote>
        <figcaption>{formatDate(quote.review_date)} · {quote.rating}/5 <code title={quote.review_id}>{quote.review_id.slice(0, 8)}</code></figcaption>
      </figure>)}</div>
      <a className="review-source" href={quotes[0].source_url}>Original review source <span aria-hidden="true">↗</span></a>
    </section>

    <div className="workflow-actions">
      <Link className="back-link" href="/load">← Back to review sources</Link>
      <Link className="primary" href="/pulse">View weekly pulse <span aria-hidden="true">→</span></Link>
    </div>
  </main>;
}
