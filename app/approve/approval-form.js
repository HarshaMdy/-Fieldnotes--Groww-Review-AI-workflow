'use client';

import { useRef, useState } from 'react';

const messages = {
  completed: 'The report was added to Notes and the unsent draft is in Gmail.',
  invalidKey: 'That approval key did not match. Check it and try again.',
  notConfigured: 'The private approval connection has not been set up.',
  webhookUnavailable: 'n8n refused the request or the test address is not listening. Check the connection before retrying.',
  notesFailed: 'n8n could not confirm the Notes update and stopped before creating a draft. Check the Doc and the n8n run before trying again.',
  draftFailed: 'The report was added to Notes. The Gmail step failed. Check Gmail and the n8n run before retrying so you don’t add the note twice.',
  unknown: 'Fieldnotes did not receive a clear result. Check the n8n run, Google Doc, and Gmail Drafts before trying again.',
};

export default function ApprovalForm() {
  const [status, setStatus] = useState('');
  const inFlight = useRef(false);
  const locked = ['sending', 'completed', 'notesFailed', 'draftFailed', 'unknown'].includes(status);

  async function submit(event) {
    event.preventDefault();
    if (inFlight.current || locked) return;
    inFlight.current = true;
    const form = event.currentTarget;
    const key = new FormData(form).get('approvalKey').trim();
    setStatus('sending');

    try {
      const response = await fetch('/api/approve', { method: 'POST', headers: { 'X-Fieldnotes-Approval': key } });
      const result = await response.json();
      setStatus(Object.hasOwn(messages, result.status) ? result.status : 'unknown');
      if (result.status !== 'invalidKey') form.reset();
    } catch {
      setStatus('unknown');
      form.reset();
    } finally {
      inFlight.current = false;
    }
  }

  return <form className="card approval-form" onSubmit={submit}>
    <h2>Approve this Groww report</h2>
    <p>Approval adds the report to the team Google Doc and creates an unsent Gmail draft.</p>
    <label htmlFor="approval-key">Private approval key</label>
    <input id="approval-key" name="approvalKey" type="password" autoComplete="off" maxLength={256} required disabled={locked} />
    <button className="primary" type="submit" disabled={locked}>{status === 'sending' ? 'Waiting for n8n…' : 'Approve and run actions'}</button>
    <p className="approval-result" role="status">{messages[status]}</p>
  </form>;
}
