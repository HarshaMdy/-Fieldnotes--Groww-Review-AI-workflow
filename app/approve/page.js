import Link from 'next/link';
import { getApprovalPreview } from '../groww-outputs';
import { formatDate, NUMBER } from '../review-format';
import WorkflowSteps from '../workflow-steps';
import CopyText from '../copy-text';
import { getApprovalConfig } from '../approval-config';
import ApprovalForm from './approval-form';
import EmailReportForm from '../email-report-form';
import { emailSettings } from '../report-email';
import { resolveReport, workerSettings } from '../report-source';

export const metadata = { title: 'Approve report | Fieldnotes' };
export const dynamic = 'force-dynamic';

export default async function ApprovePage({ searchParams }) {
  const { report: jobId } = await searchParams;
  const canEmail = Boolean(emailSettings() && (process.env.NODE_ENV === 'development' || workerSettings()));
  if (jobId) {
    const report = typeof jobId === 'string' ? await resolveReport(jobId) : null;
    return <main className="wrap main">
      <WorkflowSteps active="Approve" reportId={typeof jobId === 'string' ? jobId : undefined} />
      <section className="insights-intro" aria-labelledby="approval-title">
        <p className="eyebrow"><span /> REVIEW AND DELIVERY</p>
        <h1 id="approval-title">Take your report <em>with you.</em></h1>
        <p>{report ? `${report.product} · ${NUMBER.format(report.analyzed_review_count)} written reviews analyzed` : 'This report is not available yet. Return to Load to start an analysis.'}</p>
      </section>
      {report?.weekly_pulse && <div className="delivery-grid">
        <section className="card report-review" aria-labelledby="upload-pulse">
          <h2 id="upload-pulse">Product pulse preview</h2>
          <pre className="approval-content">{report.weekly_pulse.text}</pre>
          {report.identified_fee_issue && <p className="form-hint">Fee question: {report.identified_fee_issue.question}</p>}
        </section>
        <EmailReportForm id={jobId} configured={canEmail} />
      </div>}
      {report?.saved && <details className="card private-actions"><summary>Private team approval</summary>
        <ul className="theme-list"><li><strong>Append to team notes</strong><span>Google Docs</span></li><li><strong>Create an unsent draft</strong><span>Gmail</span></li></ul>
        <p className="form-hint">These actions use the prepared coursework report and require the private approval key.</p>
        <Link className="supporting-link" href="/approve">Open private team approval for the prepared Groww report</Link>
      </details>}
      <Link className="back-link" href={report ? `/pulse?report=${encodeURIComponent(jobId)}` : '/load'}>← {report ? 'Back to product pulse' : 'Back to review sources'}</Link>
    </main>;
  }
  const { notesEntry, emailDraft } = getApprovalPreview();
  const notesText = JSON.stringify(notesEntry, null, 2);
  const approvalConfigured = Boolean(getApprovalConfig());

  return <main className="wrap main">
    <WorkflowSteps active="Approve" />

    <section className="insights-intro" aria-labelledby="approval-title">
      <p className="eyebrow"><span /> GROWW EXAMPLE</p>
      <h1 id="approval-title">Review before <em>approval.</em></h1>
      <p>Send the finished Groww report to your inbox or review the private team action.</p>
    </section>

    <EmailReportForm id="groww" configured={canEmail} />

    <details className="card private-actions">
      <summary>Private team approval</summary>
      <p className="form-hint">Review the Notes entry and the unsent Gmail draft for the coursework workflow.</p>

    {!approvalConfigured && <aside className="approval-status" aria-label="Approval status">
      <strong>Preview only</strong>
      <p>These actions will be available after n8n is connected.</p>
    </aside>}

    <div className="pulse-grid">
      <section className="card approval-card" aria-labelledby="notes-title">
        <p className="eyebrow"><span /> NOTES ENTRY</p>
        <h2 id="notes-title">Append to team notes</h2>
        <p>Entry date <time dateTime={notesEntry.date}>{formatDate(notesEntry.date)}</time></p>
        <h3>Top themes across the review period</h3>
        <ul className="theme-list">{notesEntry.top_themes.map((theme) => <li key={theme.name}>
          <span>{theme.name}</span><strong>{NUMBER.format(theme.mentions)}</strong>
        </li>)}</ul>
        <h3>Fee question</h3>
        <p>{notesEntry.identified_fee_issue.question}</p>
        <details className="fee-details">
          <summary>View exact Notes fields</summary>
          <pre className="approval-content">{notesText}</pre>
        </details>
        <CopyText text={notesText} label="Copy Notes entry" successMessage="Notes entry copied." />
      </section>

      <section className="card approval-card" aria-labelledby="draft-title">
        <p className="eyebrow"><span /> EMAIL DRAFT</p>
        <h2 id="draft-title">Create a Gmail draft</h2>
        <dl className="draft-subject"><dt>Subject</dt><dd>{emailDraft.subject}</dd></dl>
        <details className="fee-details" open>
          <summary>Draft body</summary>
          <pre className="approval-content">{emailDraft.body}</pre>
        </details>
        <CopyText text={`Subject: ${emailDraft.subject}\n\n${emailDraft.body}`} label="Copy email draft" successMessage="Email draft copied." />
      </section>
    </div>

    {approvalConfigured && <ApprovalForm />}
    </details>

    <Link className="back-link" href="/pulse">← Back to weekly pulse</Link>
  </main>;
}
