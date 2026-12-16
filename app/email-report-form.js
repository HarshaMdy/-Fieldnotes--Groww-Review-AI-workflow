'use client';

import { useState } from 'react';

export default function EmailReportForm({ id, configured }) {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function send(event) {
    event.preventDefault();
    if (!configured || busy || sent) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setStatus('');
    try {
      const response = await fetch('/api/email-report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        id, name: values.get('name'), email: values.get('email'), consent: values.get('consent') === 'on',
      }) });
      const result = await response.json();
      if (!response.ok || result.status !== 'sent') throw new Error(result.message || 'The email could not be confirmed.');
      setSent(true);
      setStatus('The report was sent. Check your inbox.');
    } catch (err) { setStatus(err.message); }
    finally { setBusy(false); }
  }

  return <form className="card approval-form" onSubmit={send}>
    <h2>Email me the report</h2>
    <fieldset disabled={!configured || busy || sent}>
      <label>Your name <input name="name" autoComplete="name" maxLength={80} required /></label>
      <label>Your email <input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      <label className="consent-check"><input type="checkbox" name="consent" required /> Send one copy of this report to my email.</label>
      <button type="submit" className="primary">{busy ? 'Requesting email…' : 'Email me the report'}</button>
    </fieldset>
    <p role="status">{configured ? status : 'Email delivery is not connected yet.'}</p>
  </form>;
}
