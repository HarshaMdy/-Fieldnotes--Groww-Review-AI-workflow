'use client';

import { useState } from 'react';

export default function CopyText({ text, label, successMessage }) {
  const [status, setStatus] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(successMessage);
    } catch {
      setStatus('Select the text and copy it manually.');
    }
  }

  return <div className="copy-explanation">
    <button className="primary" type="button" onClick={copy}>{label}</button>
    <span role="status">{status}</span>
  </div>;
}
