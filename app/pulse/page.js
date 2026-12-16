import Link from 'next/link';
import fee from '../../fee_explainer.json';
import { formatDate } from '../review-format';
import WorkflowSteps from '../workflow-steps';
import CopyText from '../copy-text';
import { getSupportText, readWeeklyPulse } from '../groww-outputs';
import { emailSettings } from '../report-email';
import SelectedReport from '../selected-report';
import { resolveReport } from '../report-source';

export const metadata = { title: 'Groww weekly product pulse | Fieldnotes' };

function inline(text) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, index) => {
    if (part.startsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`')) return <code key={index}>{part.slice(1, -1)}</code>;
    return part;
  });
}

function PulseNote() {
  const [, ...blocks] = readWeeklyPulse().split(/\r?\n\s*\r?\n/);

  return blocks.map((block, index) => {
    const lines = block.split(/\r?\n/);
    if (block.startsWith('## ')) return <h3 key={index}>{inline(block.slice(3))}</h3>;
    if (block.startsWith('> ')) return <blockquote key={index}>{inline(block.slice(2))}</blockquote>;
    if (block.startsWith('- ')) return <ul key={index}>{lines.map((line) => <li key={line}>{inline(line.slice(2))}</li>)}</ul>;
    if (/^\d+\. /.test(block)) return <ol key={index}>{lines.map((line) => <li key={line}>{inline(line.replace(/^\d+\. /, ''))}</li>)}</ol>;
    return <p key={index}>{inline(block)}</p>;
  });
}

export default async function PulsePage({ searchParams }) {
  const { report: id } = await searchParams;
  if (typeof id === 'string') return <SelectedReport id={id} report={await resolveReport(id)} stage="Pulse" />;
  const checked = formatDate(fee.last_checked);

  return <main className="wrap main">
    <WorkflowSteps active="Pulse" />

    <section className="insights-intro" aria-labelledby="pulse-title">
      <p className="eyebrow"><span /> GROWW EXAMPLE</p>
      <h1 id="pulse-title">The weekly <em>pulse.</em></h1>
      <p>One update for Product. One answer Support can reuse.</p>
    </section>

    <div className="pulse-grid">
      <article className="card pulse-note" aria-labelledby="note-title">
        <p className="eyebrow"><span /> INTERNAL UPDATE</p>
        <h2 id="note-title">Groww weekly product pulse</h2>
        <PulseNote />
      </article>

      <section className="card support-card" aria-labelledby="explainer-title">
        <p className="eyebrow"><span /> CUSTOMER EXPLANATION</p>
        <h2 id="explainer-title">{fee.title}</h2>
        <p className="support-scope">{fee.scope}</p>
        <ul className="support-bullets">{fee.explanation_bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>
        <div className="support-sources">
          <h3>Official sources</h3>
          <ul>{fee.source_links.map((source) => <li key={source.url}><a href={source.url}>{source.label}</a></li>)}</ul>
          <p>Last checked: <time dateTime={fee.last_checked}>{checked}</time></p>
        </div>
        <CopyText text={getSupportText()} label="Copy support explanation" successMessage="Explanation copied." />
      </section>
    </div>

    <div className="workflow-actions">
      <Link className="back-link" href="/insights">← Back to Groww insights</Link>
      <Link className="primary" href="/approve">{emailSettings() ? 'Continue to Approve' : 'Review approval preview'} <span aria-hidden="true">→</span></Link>
    </div>
  </main>;
}
