import Link from 'next/link';
import report from '../review_insights.json';
import { dateRange, NUMBER } from './review-format';

export default function Page() {
  return <main className="wrap home-main">
    <section className="home-hero" aria-labelledby="home-title">
      <div className="home-copy">
        <p className="eyebrow"><span /> NEXTLEAP · MILESTONE 5</p>
        <h1 id="home-title">From reviews to <em>product decisions.</em></h1>
        <p>Explore 10 weeks of public Groww reviews. See what customers keep bringing up, what the product team could improve, and how Support could answer a recurring fee question.</p>
        <div className="home-actions">
          <Link className="primary" href="/load">Analyze Groww reviews <span aria-hidden="true">→</span></Link>
          <Link className="secondary" href="/load?source=upload">Upload a CSV</Link>
        </div>
      </div>

      <aside className="example home-example" aria-labelledby="example-title">
        <p className="example-tag"><span /> PREPARED GROWW REPORT</p>
        <h2 id="example-title">What Groww users said</h2>
        <p className="home-example-period">{NUMBER.format(report.review_count)} public reviews collected · {dateRange(report.review_dates)}</p>
        <p className="home-example-period">2,000 in the analysis dataset · 5 themes tracked</p>
        <ul className="home-signals" aria-label="Top topics by mentions">
          {report.top_themes.map((theme) => <li key={theme.name}>
            <div><span>{theme.name}</span><strong>{NUMBER.format(theme.mentions)}</strong></div>
            <i aria-hidden="true" style={{ width: `${theme.mentions / report.top_themes[0].mentions * 100}%` }} />
          </li>)}
        </ul>
        <p className="home-fee">Recurring fee question <strong>{report.identified_fee_issue.fee}</strong></p>
      </aside>
    </section>

    <section className="home-overview" aria-label="What the Groww example includes">
      <div><h2>1. Load</h2><p>Choose your review source, window, and ratings.</p></div>
      <div><h2>2. Insights</h2><p>See weekly ratings, themes, and what reviewers said.</p></div>
      <div><h2>3. Pulse</h2><p>Read the product update, actions, and fee explanation.</p></div>
      <div><h2>4. Approve</h2><p>Review the output and request an email copy.</p></div>
    </section>
  </main>;
}
